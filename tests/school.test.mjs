import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createTimelineServer} from '../server.mjs';
import {digest} from '../server/accounts.mjs';
import {openSchoolDB} from '../server/school-db.mjs';

const secret = () => randomBytes(24).toString('hex');
const setup = secret(), password = secret();
const env = {TIMELINE_TEST_DB:'memory',TIMELINE_SETUP_HASH:digest(setup)};
const person = (role,className = '11A1') => ({name:'Thành viên '+role,role,className,password,email:role+className+'@example.invalid'});

test('school accounts, classwork and personal records use the same PostgreSQL rules as deployment', async t => {
  const schoolDB = await openSchoolDB(env);
  const {server} = await createTimelineServer({env,schoolDB});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await schoolDB.close();});
  const origin = 'http://127.0.0.1:' + server.address().port;
  const client = () => {
    let cookie = '';
    async function call(path,body,status=200) {
      const headers = {Origin:origin, 'Content-Type':'application/json',Cookie:cookie};
      const response = await fetch(origin+'/api/school/'+path, {headers,method:body?'POST':'GET',body:body && JSON.stringify(body)});
      if (response.headers.has('set-cookie')) {
        const value = response.headers.get('set-cookie');
        assert.match(value,/HttpOnly; SameSite=Lax/);
        cookie = value.split(';')[0];
      }
      const data = await response.json();
      assert.equal(response.status,status,path + ': ' + (data.error?.message || response.status));
      return data;
    }
    return { call, session:()=>call('session'), list:(type,status)=>call('list?type='+type,null,status),
      save:(type,fields,id=null,status=200)=>call('save',{type,fields,id},status) };
  };
  const admin = client(), student = client(), second = client(), teacher = client(), other = client();
  const credentials = person('student');
  const ownerPassword = secret();
  let owner, ownerRecovery, learner, recoveryCode, teacherId, task, submission;
  await t.test('fresh catalogue, isolated sessions, unique registration and first administrator', async()=>{
    assert.equal((await admin.list('events')).length,132);
    assert.equal((await student.session()).user,null);
    await student.list('users',401);
    const createdOwner = await admin.call('setup',{...person('admin'),code:setup});
    owner = createdOwner.user;
    ownerRecovery = createdOwner.recoveryCode;
    assert.equal(owner.username,'admin');
    await admin.call('setup',{...person('admin'),code:setup},409);
    assert.equal((await admin.list('users')).length,1);
    const created = await student.call('register',{...credentials,username:'admin'});
    learner = created.user;
    assert.equal(learner.username,undefined);
    recoveryCode = created.recoveryCode;
    await other.call('register',{...credentials,email:credentials.email.toUpperCase()},409);
    await other.call('register',person('student','11B2'));
    await second.call('login',credentials);
    assert.deepEqual((await second.session()).user,learner);
    assert.equal((await student.list('quizResults')).length,0);
    assert.equal((await student.list('users')).length,1);
    assert.equal((await student.call('register',person('admin','11B2'),400)).error.message,'Lựa chọn không hợp lệ.');
  });
  await t.test('only the original administrator can sign in and recover with the reserved name',async()=>{
    const browser = client();
    const login = {email:'  AdMiN ',password};
    await browser.call('login',{...login,password:secret()},401);
    assert.equal((await browser.session()).user,null);
    assert.equal((await browser.call('login',login)).user.id,owner.id);
    await browser.call('logout',{});
    assert.equal((await browser.call('login',person('admin'))).user.id,owner.id);
    await browser.call('recover',{email:'admin',code:ownerRecovery,password:ownerPassword});
    assert.equal((await admin.session()).user,null);
    await browser.call('recover',{email:'admin',code:ownerRecovery,password:secret()},400);
    assert.equal((await admin.call('login',{email:'admin',password:ownerPassword})).user.id,owner.id);
    owner = await admin.save('users',{name:'Chủ lớp',email:'changed@example.invalid',username:'other'},owner.id);
    assert.equal(owner.username,'admin');
    assert.equal((await browser.call('login',{email:'admin',password:ownerPassword})).user.email,owner.email);
    await browser.call('logout',{});
  });
  await t.test('teacher approval, class isolation and server permissions',async()=>{
    assert.equal((await teacher.call('register',person('teacher'))).pending,true);
    await teacher.call('login',person('teacher'),403);
    teacherId = (await admin.list('users')).find(u=>u.role==='teacher').id;
    await admin.save('users',{status:'active'},teacherId);
    await teacher.call('login',person('teacher'));
    const roster = await teacher.list('users');
    assert.equal(roster.length,2);
    assert.equal(roster.find(u=>u.id === learner.id).email,undefined);
    await student.save('users',{role:'admin'},learner.id,403);
    await student.save('users',{className:'11B2'},learner.id,403);
    await student.save('assignments',{},null,403);
    await teacher.save('assignments',{className:'11B2',status:'published'},null,403);
    const snapshot = JSON.stringify(await admin.call('export'));
    for (const name of ['password_hash','recovery_hash',password,recoveryCode]) assert(!snapshot.includes(name));
  });
  await t.test('save draft on another device, submit once, grade, receive feedback',async()=>{
    const content = 'Phân tích nguyên nhân, diễn biến và ý nghĩa của một bước ngoặt trong lịch sử dân tộc Việt Nam.';
    const dueDate = new Date(Date.now()+86400000).toISOString().slice(0,10);
    task = await teacher.save('assignments',{title:'Bài viết lịch sử',description:content,className:'11A1',status:'published',dueDate});
    assert.equal((await student.list('assignments'))[0].id,task.id);
    assert.deepEqual(await other.list('assignments'),[]);
    await other.save('submissions',{assignmentId:task.id,content,status:'pending'},null,403);
    const fields = {assignmentId:task.id,content,status:'draft'};
    submission = await student.save('submissions',fields);
    assert.deepEqual(await teacher.list('submissions'),[]);
    assert.equal((await second.list('submissions'))[0].content,content);
    await second.save('submissions',{...fields,status:'pending',score:10},submission.id);
    await student.save('submissions',fields,submission.id,409);
    assert.equal((await teacher.list('submissions'))[0].score,null);
    const feedback = 'Cần nêu cụ thể dẫn chứng.';
    await teacher.save('submissions',{status:'graded',feedback,score:8.5},submission.id);
    await student.save('submissions',fields,submission.id,409);
    assert.equal((await student.list('submissions'))[0].score,8.5);
    assert.equal((await student.list('submissions'))[0].feedback,feedback);
    assert.equal((await student.list('notifications')).length,1);
    assert.deepEqual(await other.list('notifications'),[]);
  });
  await t.test('server recomputes practice scores, keeps notes private and preserves progress',async()=>{
    const q = (await student.list('quizQuestions'))[0];
    const result = await student.save('quizResults',{score:0,answers:[{questionId:q.id,selectedIndex:q.correctIndex}]});
    assert.equal(result.score,1);
    await student.save('notes',{title:'Tự học',content:'Hãy xem lại ảnh này',eventId:'e37'});
    await student.save('progress',{eventId:'e37',completed:true});
    assert.equal((await second.list('notes')).length,1);
    assert.equal((await teacher.list('notes')).length,0);
    assert.equal((await teacher.list('progress')).length,1);
    assert.equal((await second.list('quizResults')).length,1);
  });
  await t.test('one-use recovery, global sign-out, new password and suspension',async()=>{
    const updated = {...credentials,password:secret()};
    await student.call('recover',{...updated,code:recoveryCode});
    await student.call('recover',{...updated,code:recoveryCode},400);
    assert.equal((await second.session()).user,null);
    await second.call('login',credentials,401);
    await second.call('login',updated);
    await student.call('login',updated);
    await student.call('password',{currentPassword:updated.password,password:secret()});
    assert.equal((await second.session()).user,null);
    assert.equal((await student.session()).user.id,learner.id);
    await admin.save('users',{status:'disabled'},learner.id);
    assert.equal((await student.session()).user,null);
    await student.list('submissions',401);
    await admin.call('logout',{});
    assert.equal((await admin.session()).user,null);
  });
  await t.test('later admins cannot take the alias and it never authenticates a demoted owner',async()=>{
    const oldOwner = client(), manager = client();
    const current = secret();
    const nextAdmin = {...person('admin','99C'),username:'admin',status:'active',password:current};
    const primary = client();
    await primary.call('login',{email:owner.email,password:ownerPassword});
    const added = await primary.save('users',nextAdmin);
    assert.equal(added.username,undefined);
    await manager.call('login',nextAdmin);
    await manager.save('users',{role:'student',className:'12A1'},owner.id);
    await oldOwner.call('login',{email:'admin',password:ownerPassword},401);
    await oldOwner.call('login',{email:'admin',password:current},401);
    assert.equal((await oldOwner.call('login',{email:owner.email,password:ownerPassword})).user.role,'student');
  });
});
