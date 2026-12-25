import { catalogNames, saveItem } from './school-db.mjs';
import { check, choice, className, required, text } from './accounts.mjs';
import { deadline, forClass, lockReason } from '../js/classwork.js';
import { validateEventDate } from '../js/teacher.js';

const personal = ['progress','bookmarks','quizResults','notifications','notes'];
const buckets = [...catalogNames, ...personal, 'users','assignments','submissions'];
const live = item => item && !['archived','disabled'].includes(item.status);
const published = item => ['published','active'].includes(item.status);
const range = (number,min,max) => {
  check(Number.isInteger(number) && number >= min && number <= max, `Giá trị cần từ ${min} đến ${max}.`);
  return number;
};
const optional = (value,max) => text(value ?? '',0,max);

export async function settings(sql) {
  return (await sql(`SELECT data FROM tl_system WHERE id='settings'`)).rows[0].data;
}
export async function configure(sql, user, body) {
  required(user,'admin');
  const data = {
    schoolName: text(body.schoolName,3,100), defaultClass: className(body.defaultClass),
    feedbackDays: range(body.feedbackDays,1,30), quizLength: range(body.quizLength,3,30),
    allowLate: body.allowLate === true, sourceReminder: body.sourceReminder === true,
  };
  await sql(`UPDATE tl_system SET data=$1 WHERE id='settings'`,[JSON.stringify(data)]);
  return data;
}
async function item(sql,bucket,id) {
  const found = await sql('SELECT data FROM tl_items WHERE bucket=$1 AND id=$2',[bucket,text(id,1,120)]);
  check(live(found.rows[0]?.data), 'Bản ghi không tồn tại hoặc đã được lưu trữ.',404);
  return found.rows[0].data;
}
async function records(sql,bucket,where='',params=[]) {
  const result = await sql(`SELECT data FROM tl_items WHERE bucket=$1 AND data->>'status'<>'archived' ${where}
    ORDER BY data->>'createdAt',length(id),id`,[bucket,...params]);
  return result.rows.map(row=>row.data);
}
export async function list(sql,user,bucket) {
  choice(bucket,buckets);
  if (catalogNames.includes(bucket)) {
    const rows = await records(sql,bucket);
    if (user?.role === 'admin') return rows;
    if (user?.role === 'teacher') return rows.filter(row => published(row) || row.authorId === user.id);
    return rows.filter(published).map(({authorId, ...row}) => row);
  }
  required(user);
  if (bucket === 'users') {
    if (user.role === 'student') return [user];
    if (user.role === 'teacher') {
      const students = await sql(`SELECT profile - 'email' AS profile FROM tl_accounts WHERE profile->>'role'='student'
        AND profile->>'status'='active' AND profile->>'className'=$1 ORDER BY profile->>'name'`,[user.className]);
      return [user, ...students.rows.map(r => r.profile)];
    }
    const result = await sql(`SELECT profile FROM tl_accounts WHERE profile->>'status'<>'archived' ORDER BY profile->>'createdAt' DESC`);
    return result.rows.map(r => r.profile);
  }
  if (['notifications','bookmarks','notes'].includes(bucket)) return records(sql,bucket,`AND data->>'userId'=$2`,[user.id]);
  if (user.role === 'admin') return records(sql,bucket);
  if (bucket === 'assignments') {
    if (user.role === 'teacher') return records(sql,bucket,`AND data->>'teacherId'=$2 AND data->>'className'=$3`,[user.id,user.className]);
    const rows = await records(sql,bucket,`AND data->>'className'=$2`,[user.className]);
    return rows.filter(row=>forClass(row,user));
  }
  if (user.role === 'student') return records(sql,bucket,`AND data->>'userId'=$2`,[user.id]);
  if (bucket === 'submissions') return records(sql,bucket,`AND data->>'status'<>'draft' AND data->>'assignmentId' IN
    (SELECT id FROM tl_items WHERE bucket='assignments' AND data->>'teacherId'=$2 AND data->>'className'=$3 AND data->>'status'<>'archived')`,[user.id,user.className]);
  return records(sql,bucket,`AND data->>'userId' IN (SELECT id FROM tl_accounts WHERE profile->>'role'='student'
    AND profile->>'className'=$2 AND profile->>'status'='active')`,[user.className]);
}

async function assignment(sql,user,old,body) {
  required(user,'teacher');
  check(!old || old.teacherId === user.id && old.className === user.className, 'Chỉ giáo viên giao bài được sửa.',403);
  if (old && body.status === 'archived') return {status:'archived'};
  const status = choice(body.status,['published','closed','draft']);
  check(className(body.className) === user.className,'Chỉ được giao bài cho lớp phụ trách.',403);
  const dueDate = text(body.dueDate,10,10);
  check(/^\d{4}-\d\d-\d\d$/.test(dueDate) && Number.isFinite(deadline(dueDate)) &&
    new Date(dueDate).toISOString().slice(0,10) === dueDate,'Hạn nộp không hợp lệ.');
  check(old || deadline(dueDate) >= Date.now(),'Hạn nộp phải từ hôm nay.');
  if (old && status === 'draft' && old.status !== 'draft') {
    const answers = await records(sql,'submissions',`AND data->>'assignmentId'=$2`,[old.id]);
    check(!answers.length, 'Đã có bài làm, hãy đóng bài thay vì chuyển thành nháp.',409);
  }
  return {teacherId:user.id, className:user.className, title:text(body.title,5), description:text(body.description,30,6000),
    dueDate,status,points:10};
}
async function submit(sql,user,old,body) {
  const assignmentId = old?.assignmentId || text(body.assignmentId);
  const task = await item(sql,'assignments',assignmentId);
  if (user.role === 'teacher') {
    check(old && task.teacherId === user.id && task.className === user.className,'Không thể chấm bài này.',403);
    check(['pending','graded'].includes(old.status) && body.status === 'graded','Chỉ chấm bài đã nộp.',409);
    const score = body.score;
    check(Number.isFinite(score) && score >= 0 && score <= 10,'Điểm phải từ 0 đến 10.');
    const feedback = text(body.feedback,1,4000);
    await saveItem(sql,'notifications',null,{userId:old.userId,title:'Bạn có phản hồi mới',read:false,
      message:`Bài “${task.title}” đã được chấm ${score}/10. Mở bài để xem nhận xét.`,href:'./student-submission.html'});
    return {status:'graded',score,feedback,gradedBy:user.id,gradedAt:new Date().toISOString()};
  }
  required(user,'student');
  check(forClass(task,user) && (!old || old.userId === user.id),'Bài không thuộc lớp của bạn.',403);
  const config = await settings(sql);
  const reason = lockReason({...task,allowLate:config.allowLate},old);
  check(!reason, reason + '. Không thể sửa bài.',409);
  const status = choice(body.status,['draft','pending']);
  const content = text(body.content,status === 'draft' ? 10 : 80,30000);
  return {userId:user.id, assignmentId, status, content, score:null,feedback:'',
    submittedAt:status === 'draft' ? null : new Date().toISOString(),late:Date.now()>deadline(task.dueDate)};
}
async function quiz(sql,user,body) {
  required(user,'student');
  const questions = await list(sql,user,'quizQuestions');
  check(Array.isArray(body.answers) && body.answers.length > 0 && body.answers.length <= 30, 'Bài làm chưa hợp lệ.');
  const seen = new Set();
  const answers = body.answers.map(entry => {
    const question = questions.find(q=>q.id === entry?.questionId);
    check(question && !seen.has(question.id) && (!body.periodId || question.periodId === body.periodId), 'Kiểm tra lại bộ câu hỏi.');
    seen.add(question.id);
    const selectedIndex = range(entry.selectedIndex,0,question.options.length-1);
    return {questionId:question.id, selectedIndex, correct:selectedIndex === question.correctIndex};
  });
  return {userId:user.id,answers,total:answers.length,score:answers.filter(a=>a.correct).length,
    periodId:body.periodId || null, durationSeconds:range(body.durationSeconds ?? 0,0,31536000),completedAt:new Date().toISOString()};
}

function stringList(values,limit,max) {
  check(Array.isArray(values) && values.length <= limit,'Danh sách không hợp lệ.');
  return values.map(value=>text(value,1,max));
}
async function content(sql,user,bucket,old,body) {
  required(user,'teacher','admin');
  check(!old?.authorId || old.authorId === user.id || user.role === 'admin','Chỉ tác giả hoặc quản trị được sửa nội dung này.',403);
  if (bucket === 'periods' && old && !old.authorId) required(user,'admin');
  const authorId = old ? old.authorId : user.id;
  if (old && body.status === 'archived') {
    if (bucket === 'periods') {
      const related = await sql(`SELECT 1 FROM tl_items WHERE bucket IN ('events','timelines','quizQuestions')
        AND data->>'periodId'=$1 AND data->>'status'<>'archived' LIMIT 1`,[old.id]);
      check(!related.rows.length, 'Cần chuyển hoặc lưu trữ các mục đang dùng giai đoạn này.',409);
    }
    return {status:'archived'};
  }
  if (bucket === 'periods') {
    const startYear = range(body.startYear,-4000,2200);
    const endYear = range(body.endYear,startYear,2200);
    const name = text(body.name,5);
    check(/^#[a-f\d]{6}$/i.test(body.color), 'Màu không hợp lệ.');
    const periods = await records(sql,'periods');
    check(!periods.some(row=>row.id !== old?.id && row.name.toLowerCase() === name.toLowerCase()), 'Trùng tên giai đoạn.',409);
    if (old) {
      const events = await records(sql,'events',`AND data->>'periodId'=$2`,[old.id]);
      check(events.every(event => event.year>=startYear && event.year<=endYear),'Có sự kiện nằm ngoài giai đoạn đã sửa.');
    }
    return {name,startYear,endYear,authorId,color:body.color,grade:text(body.grade,1,20),description:text(body.description,20,2000)};
  }
  const status = choice(body.status,['published','draft']);
  const base = {status,authorId};
  const available = await list(sql,user,'events');
  function related(id) {
    const found = available.find(row=>row.id === id);
    check(found && (status === 'draft' || published(found)), 'Sự kiện liên quan cần được công bố trước.');
    return found;
  }
  if (bucket === 'causalityLinks') {
    const from = related(body.fromEventId), to = related(body.toEventId);
    check(from.year <= to.year, 'Hãy kiểm tra trình tự nguyên nhân và hệ quả.');
    const links = (await records(sql,bucket)).filter(row=>row.id !== old?.id);
    check(!links.some(l=>l.fromEventId===from.id && l.toEventId===to.id), 'Liên kết đã tồn tại.',409);
    const reach = new Set([to.id]);
    for (const id of reach) {
      check(id !== from.id, 'Liên kết tạo chu trình.');
      for (const edge of links) if (edge.fromEventId === id) reach.add(edge.toEventId);
    }
    return {...base,fromEventId:from.id,toEventId:to.id,label:text(body.label),description:text(body.description,20,4000)};
  }
  const period = await item(sql,'periods',body.periodId);
  base.periodId = period.id;
  if (bucket === 'events') {
    const year = range(body.year,period.startYear,period.endYear);
    const source = optional(body.source,1500);
    check(!source || /^https:\/\/[^\s]+$/i.test(source), 'Nguồn cần dùng HTTPS.');
    let date;
    try { date = validateEventDate(optional(body.date,60),year); }
    catch (error) { check(false,error.message); }
    return {...base,name:text(body.name,5), year,date,source, image:old?.image || './assets/heritage.svg',
      location:optional(body.location,250), description:text(body.description,30,6000), context:optional(body.context,6000),
      significance:optional(body.significance,6000),people:stringList(body.people || [],12,250),tags:stringList(body.tags || [],12,250)};
  }
  if (bucket === 'timelines') {
    const ids = [...new Set(stringList(body.eventIds,300,120))];
    check(ids.length >= 2, 'Cần ít nhất hai sự kiện.');
    const eventIds = ids.map(related).sort((a,b)=>a.year-b.year).map(row=>row.id);
    return {...base,eventIds,title:text(body.title,5),description:optional(body.description,1500),visibility:'public'};
  }
  const options = stringList(body.options,4,500);
  check(new Set(options.map(v=>v.toLowerCase())).size === 4, 'Cần bốn phương án khác nhau.');
  const eventId = body.eventId ? related(body.eventId).id : '';
  return {...base,options,eventId,correctIndex:range(body.correctIndex,0,3),prompt:text(body.prompt,10,2000),
    difficulty:choice(body.difficulty,['easy','medium','hard']),explanation:text(body.explanation,20,2000)};
}

export async function mutate(sql,user,bucket,id,body) {
  required(user);
  choice(bucket,buckets);
  const old = id ? await item(sql,bucket,id) : null;
  check(!body.version || old?.updatedAt === body.version, 'Dữ liệu vừa thay đổi. Hãy tải lại trước khi sửa.',409);
  let fields;
  if (catalogNames.includes(bucket)) fields = await content(sql,user,bucket,old,body);
  else if (bucket === 'assignments') fields = await assignment(sql,user,old,body);
  else if (bucket === 'submissions') fields = await submit(sql,user,old,body);
  else {
    check(!old || old.userId === user.id,'Chỉ được sửa dữ liệu của mình.',403);
    if (bucket === 'notifications') {
      check(old && body.read === true, 'Chỉ có thể đánh dấu đã đọc.');
      fields = {read:true};
    } else if (old && body.status === 'archived' && ['bookmarks','notes','quizResults'].includes(bucket)) {
      fields = {status:'archived'};
    } else if (bucket === 'quizResults') {
      check(!old, 'Kết quả đã được ghi nhận.',409);
      fields = await quiz(sql,user,body);
    } else if (bucket === 'notes') {
      required(user,'student');
      const eventId = body.eventId ? (await item(sql,'events',body.eventId)).id : null;
      fields = {userId:user.id,eventId,title:text(body.title,1,150),content:text(body.content,10,12000)};
    } else {
      choice(bucket,['progress','bookmarks']);
      const event = await item(sql,'events',old?.eventId || body.eventId);
      check(published(event), 'Sự kiện chưa công bố.');
      if (!old) {
        const existing = await records(sql,bucket,`AND data->>'userId'=$2 AND data->>'eventId'=$3`,[user.id,event.id]);
        if (existing.length) return existing[0];
      }
      fields = {userId:user.id,eventId:event.id};
      if (bucket === 'progress') Object.assign(fields,{completed:true,completedAt:new Date().toISOString()});
    }
  }
  return saveItem(sql,bucket,old,fields);
}
