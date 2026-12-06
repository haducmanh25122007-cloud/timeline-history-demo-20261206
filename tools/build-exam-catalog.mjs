/** Source links and answer keys checked on 07/12/2026 (Asia/Saigon). */
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {validatePractice} from '../js/exam-model.js';

export const EXAM_SOURCES = Object.freeze({
  official2026:'https://xaydungchinhsach.chinhphu.vn/thi-tot-nghiep-thpt-2026-de-thi-mon-lich-su-va-goi-y-dap-an-119260612112703181.htm',
  answers2026:'https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/20/7dapanlichsu-17819196914721970859491.pdf',
  official2024:'https://xaydungchinhsach.chinhphu.vn/thi-tot-nghiep-thpt-2024-de-thi-goi-y-dap-an-mon-lich-su-119240628130122299.htm',
  paper2025:'https://vnexpress.net/de-mon-su-thi-tot-nghiep-thpt-2025-4906326.html',
  answers2025:'https://vnexpress.net/dap-an-chinh-thuc-11-mon-thi-tot-nghiep-thpt-2025-4908021-p8.html',
  paper2023:'https://vnexpress.net/de-va-dap-an-mon-lich-su-thi-tot-nghiep-thpt-4621627.html',
  answers2023:'https://vnexpress.net/de-va-dap-an-mon-lich-su-thi-tot-nghiep-thpt-4621627-p2.html',
  paper2022:'https://vnexpress.net/de-va-goi-y-dap-an-24-ma-de-lich-su-tot-nghiep-thpt-4485196.html',
  scoring:'https://vnexpress.net/thi-sinh-tam-tu-vi-cach-tinh-diem-trac-nghiem-moi-4813196.html',
  // PDF page 2, column 0841. D = Đúng, S = Sai. Independently read twice.
  key0841:'D D B B C A C B B C B A B B C C A B C A D A D B',
  trueFalse0841:['DSSD','SDDS','SSDD','SDSS'],
  pages0841:[
    'https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/12/lichsu1-1781237640753705363530.jpg',
    'https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/12/lichsu2-1781237665827838285156.jpg',
    'https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/12/lichsu3-1781237689331878662506.jpg',
    'https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/12/lichsu4-1781237725421879676900.jpg',
  ],
});

export async function buildExamCatalog(root) {
  const s=EXAM_SOURCES;
  const authored=JSON.parse(await readFile(path.join(root,'assets/data/exam-practices.json'),'utf8'));
  const official={id:'thpt-2026-0841',title:'Đề tốt nghiệp 2026 · Mã 0841',year:2026,code:'0841',kind:'official',
    curriculum:'2018',durationMinutes:50,answerSheet:true,
    description:'Làm đề thật bằng ảnh trang đề gốc và phiếu trả lời. Đọc từng trang đề, chọn A–D hoặc Đúng/Sai trên phiếu. Chấm theo bảng đáp án chính thức của Bộ GD&ĐT, đúng mã 0841.',
    source:{name:'Báo điện tử Chính phủ · Đề Bộ GD&ĐT',url:s.official2026},
    answerSource:{name:'Bộ GD&ĐT · PDF đáp án, trang 2, cột 0841',url:s.answers2026},
    paperPages:s.pages0841.map((url,index)=>({url,alt:`Đề Lịch sử tốt nghiệp THPT 2026 · Mã 0841 · Trang ${index+1}/4`})),
    questions:[
      ...s.key0841.split(' ').map((answer,index)=>({id:`q${index+1}`,type:'mcq',prompt:`Câu ${index+1} · Phần I`,options:['A','B','C','D'],answer:'ABCD'.indexOf(answer),explanation:`Đáp án chính thức mã 0841, Phần I câu ${index+1}: ${answer}. Xem nguyên văn câu hỏi trong ảnh đề gốc và đối chiếu bảng đáp án Bộ GD&ĐT.`})),
      ...s.trueFalse0841.map((answers,index)=>({id:`tf${index+1}`,type:'true-false',prompt:`Câu ${index+1} · Phần II`,statements:[...answers].map((answer,part)=>({text:`Ý ${'abcd'[part]}) · Xem mệnh đề trong đề gốc`,answer:answer==='D',explanation:`Bảng đáp án chính thức mã 0841, Phần II câu ${index+1}, ý ${'abcd'[part]}: ${answer==='D'?'Đúng':'Sai'}.`})),explanation:'Đối chiếu PDF đáp án chính thức, trang 2, cột 0841. TimeLine chấm phiếu trả lời; không thay thế lời giải chi tiết của giáo viên.'})),
    ]};
  const archive=(year,code,curriculum,url,answerUrl,answerKind,notes)=>({id:`thpt-${year}`,year,code,curriculum,title:`Đề thi tốt nghiệp THPT ${year} · Lịch sử`,durationMinutes:50,questionCount:curriculum==='2018'?28:40,
    format:curriculum==='2018'?'24 câu chọn một đáp án + 4 câu đúng/sai (mỗi câu 4 ý)':'40 câu trắc nghiệm, mỗi câu 4 lựa chọn',
    source:{name:url.includes('chinhphu.vn')?'Báo điện tử Chính phủ':'VnExpress',url},answerSource:{name:answerKind==='official'?'Đáp án Bộ GD&ĐT được công bố':'Gợi ý đáp án tham khảo tại VnExpress',url:answerUrl},answerKind,notes});
  const papers=[
    {...archive(2026,'0841','2018',s.official2026,s.answers2026,'official','Đề gốc và PDF đáp án chính thức. Có phiếu trả lời 50 phút trên TimeLine.'),practiceId:official.id},
    archive(2025,'0827','2018',s.paper2025,s.answers2025,'official','Đề theo chương trình 2018. Trang đáp án chính thức có nhiều mã; chọn đúng 0827 khi đối chiếu.'),
    archive(2024,'319','2006',s.official2024,s.official2024,'official','Báo điện tử Chính phủ đăng đề mã 319 và bảng đáp án Bộ GD&ĐT. Cấu trúc cũ để tham khảo kiến thức.'),
    archive(2023,'310','2006',s.paper2023,s.answers2023,'reference','Đề gốc mã 310. Bảng trên trang báo là đáp án cập nhật/tham khảo; chưa gắn nhãn đáp án chính thức của Bộ.'),
    archive(2022,'323','2006',s.paper2022,s.paper2022,'reference','Đề gốc và gợi ý đáp án của Tuyensinh247 đăng trên VnExpress; đây là đáp án tham khảo.'),
  ];
  const practices=[official,...authored];
  practices.forEach(validatePractice);
  const data={schemaVersion:1,updatedAt:'2026-12-07',scoringSource:{name:'Cách tính điểm trắc nghiệm từ 2025',url:s.scoring},papers,practices};
  await writeFile(path.join(root,'assets/data/exams.json'),JSON.stringify(data,null,2)+'\n');
  return {papers:papers.length,practices:practices.length};
}

if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  console.log(await buildExamCatalog(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')));
}
