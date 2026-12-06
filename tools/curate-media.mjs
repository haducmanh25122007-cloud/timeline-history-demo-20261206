/** Rebuild the checked local selection from the saved Commons metadata audit.
 * No automatic search result is published: each index/caption below was selected
 * after reading its description, date, attribution and licensing metadata. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..');
const originals = path.join(root, '.preview/media-originals');
const records = JSON.parse(await fs.readFile(path.join(root, 'tools/media-research-20261206.json'), 'utf8'));
const selected = [
  ['temple',3,'Ảnh di sản đương đại','Khuê Văn Các, Văn Miếu – Quốc Tử Giám, ảnh chụp năm 2014; công trình Khuê Văn Các có niên đại muộn hơn sự kiện lập Văn Miếu năm 1070.', ['e3','e4'],['p1']],
  ['independence',3,'Ảnh tư liệu','Quảng trường Ba Đình ngày 2/9/1945, trong lễ Tuyên ngôn Độc lập.',['e48'],['p4']],
  ['hcm',1,'Ảnh chân dung tư liệu','Chân dung Hồ Chí Minh, khoảng năm 1947 theo trường niên đại trong hồ sơ nguồn; tên tệp ghi 1946. Ảnh dùng để nhận diện nhân vật, không chụp các hoạt động thập niên 1920.',['e23','e37','e42'],['p3']],
  ['dienbien',0,'Ảnh tư liệu sau trận đánh','Bộ đội cắm cờ tại sở chỉ huy Pháp ở Điện Biên Phủ, 1954. Không dùng ảnh để khẳng định khoảnh khắc giao chiến; ảnh biểu tượng sau trận đánh có thể được bố trí chụp lại.',['e58','e59'],['p5']],
  ['trail',0,'Ảnh tư liệu cùng chủ đề','Ảnh đường Trường Sơn ở khu vực Khe Sanh, đề ngày 28/4/1967 trong tên hồ sơ; không phải ảnh ngày mở tuyến năm 1959.',['e62'],[]],
  ['paris',0,'Ảnh tư liệu','William Rogers ký Hiệp định Paris ngày 27/1/1973, ảnh Robert LeRoy Knudsen.',['e70'],['p6']],
  ['saigon',3,'Ảnh di sản đương đại','Dinh Độc Lập trong ảnh chụp ngày 28/9/2013 của Gary Todd; dùng để nhận diện địa điểm, không phải ảnh ngày 30/4/1975.',['e72'],[]],
  ['bastille',1,'Tranh lịch sử','Prise de la Bastille, tranh màu nước Jean-Pierre Houël, 1789, bộ sưu tập Gallica/BnF. Đây là tranh, không phải ảnh chụp.',['e85'],['p8']],
  ['meiji',2,'Ảnh chân dung tư liệu','Thiên hoàng Minh Trị, tháng 10/1873, hồ sơ ảnh lưu tại The Metropolitan Museum of Art; không phải ảnh thời điểm khởi đầu Duy tân năm 1868.',['e87'],[]],
  ['armistice',0,'Ảnh tư liệu','Đám đông trước Cung điện Buckingham, London, ngày đình chiến 11/11/1918. Hồ sơ Q 47852, Imperial War Museums.',['e90'],[]],
  ['october',0,'Ảnh tư liệu sau sự kiện','Cung điện Mùa Đông sau khi bị chiếm, Petrograd, 1917; ảnh Pyotr Novitsky. Nguồn ghi ngày 26/10 theo lịch cũ và 7/11 trong siêu dữ liệu; không dùng ảnh để suy ra lịch ngày chính xác của thời điểm chụp.',['e89'],[]],
  ['depression',0,'Ảnh tư liệu cùng chủ đề','Migrant Mother, Dorothea Lange, California, tháng 3/1936; phản ánh đời sống trong Đại khủng hoảng, không chụp phiên sụp đổ chứng khoán năm 1929.',['e91'],[]],
  ['china',0,'Ảnh tư liệu','Mao Trạch Đông tuyên bố thành lập nước Cộng hòa Nhân dân Trung Hoa ngày 1/10/1949. Tác giả ảnh gốc chưa xác định; tệp Commons do Orihara1 cung cấp.',['e94'],[]],
  ['africa',0,'Bản đồ hồi cố','Bản đồ Liên Hợp Quốc thể hiện tình hình phi thực dân hóa và thành viên LHQ năm 1960; hồ sơ nguồn ghi thời điểm tạo bản đồ tháng 11/1975.',['e95'],['p11']],
  ['bandung',0,'Ảnh tư liệu','Các đại biểu Hội nghị Á–Phi tại Bandung, tháng 4/1955. Tác giả ảnh chưa xác định; nguồn Nehru Memorial Museum and Library.',['e100'],[]],
  ['pyramids',0,'Ảnh di sản đương đại','Quần thể kim tự tháp Giza trong ảnh chụp ngày 19/6/2006 của Ricardo Liberato; ảnh di tích còn lại, không phải ảnh thời Ai Cập cổ đại.',[],['p9']],
  ['angkor',0,'Ảnh di sản đương đại','Mặt trước quần thể Angkor Wat, ảnh chụp ngày 25/11/2005 của Bjørn Christian Tørrissen; dùng để tìm hiểu di sản văn minh Khmer, không phải ảnh thời điểm xây dựng.',[],['p12']],
  ['cern',0,'Ảnh hiện vật đương đại','Máy tính NeXT từng dùng làm máy chủ Web đầu tiên, trưng bày tại CERN trong ảnh ngày 10/8/2005 của Coolcaesar; không phải ảnh thời điểm đề xuất Web năm 1989.',['e104'],[]],
  ['steam',1,'Ảnh hiện vật đương đại','Máy hơi nước Boulton & Watt chế tạo năm 1785, trong ảnh tại Powerhouse Museum ngày 14/10/2014 của David Maciulaitis; ảnh hiện vật, không phải ảnh thế kỷ XVIII.',[],['p10']],
  ['tourane',0,'Tranh tư liệu','Tàu chiến Pháp tại Đà Nẵng năm 1858, tranh tư liệu từ hồ sơ Commons; tác giả chưa xác định. Đây là tranh, không phải ảnh chụp.',['e13'],['p2']],
  ['bronze',0,'Ảnh hiện vật đương đại','Trống đồng Đông Sơn trong ảnh Gary Todd tại Bảo tàng Lịch sử Quốc gia Việt Nam; ảnh trưng bày hiện vật, không phải ảnh đời sống thời Văn Lang – Âu Lạc.',[],['p13']],
];
const clean = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim();
const manifest = {version:1, checkedAt:'2026-12-06', policy:'Tư liệu tuyển chọn có nguồn/giấy phép; ảnh cùng chủ đề và ảnh chụp di sản đương đại được ghi rõ, không coi là ảnh trực tiếp của mọi sự kiện.',items:[]};
await fs.mkdir(path.join(root,'assets/history-media'),{recursive:true});
await fs.mkdir(originals,{recursive:true});
for (const [id,index,kind,caption,eventIds,periodIds] of selected) {
  const page = records.findLast(item=>item.id===id && item.candidates?.[index])?.candidates?.[index];
  const info = page?.imageinfo?.[0];
  if (!info) throw new Error(`Missing checked metadata: ${id}`);
  const metadata = info.extmetadata || {};
  const license = clean(metadata.LicenseShortName?.value);
  if (!/^(?:Public domain|CC0|CC BY(?:-SA)? [1-4]\.0)$/.test(license)) throw new Error(`Unsupported license: ${id} ${license}`);
  const extension = /\.png$/i.test(page.title) ? 'png' : 'jpg';
  const relative = `assets/history-media/${id}.${extension}`;
  const remote = new URL(info.thumburl || info.url); remote.search = '';
  if (!['upload.wikimedia.org','thumb.wikimedia.org'].includes(remote.hostname)) throw new Error('Unapproved media host');
  const local = path.join(originals,`${id}.${extension}`);
  let bytes;
  try { bytes = await fs.readFile(local); } catch { /* Fetch only missing assets. */ }
  if (!bytes) {
    const response = await fetch(remote,{headers:{'User-Agent':'TimeLineHistoryEducationalDemo/4.0 (local curated archive; non-commercial teaching prototype)'},signal:AbortSignal.timeout(30000)});
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error(`${id}: HTTP ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 1000 || !(bytes[0]===0xff&&bytes[1]===0xd8 || bytes[0]===0x89&&bytes[1]===0x50)) throw new Error(`${id}: invalid image`);
    await fs.writeFile(local,bytes);
  }
  manifest.items.push({id,title:page.title.replace(/^File:/,''),type:'image',kind,caption,author:clean(metadata.Artist?.value)||'Không ghi trong trường tác giả; xem hồ sơ nguồn',license,licenseUrl:String(metadata.LicenseUrl?.value||'https://commons.wikimedia.org/wiki/Commons:Public_domain').replace(/^http:/,'https:'),source:info.descriptionurl,remoteUrl:remote.href,url:`./${relative}`,width:info.thumbwidth||info.width,height:info.thumbheight||info.height,bytes:bytes.length,dateRecorded:clean(metadata.DateTimeOriginal?.value),eventIds,periodIds});
  console.log(`${id}: ${bytes.length} bytes`);
}
// NASA's own image gallery identifies the astronaut, photographer and frame.
const nasaFile = path.join(originals,'apollo.jpg');
try { await fs.access(nasaFile); } catch {
  const response = await fetch('https://images-assets.nasa.gov/image/as11-40-5903/as11-40-5903~medium.jpg',{signal:AbortSignal.timeout(30000)});
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error(`NASA image HTTP ${response.status}`);
  await fs.writeFile(nasaFile,Buffer.from(await response.arrayBuffer()));
}
manifest.items.push({id:'apollo',title:'AS11-40-5903',type:'image',kind:'Ảnh tư liệu',caption:'Buzz Aldrin trên Mặt Trăng trong nhiệm vụ Apollo 11 năm 1969; ảnh Neil Armstrong, NASA, khung phim AS11-40-5903. Không nhầm người trong ảnh với người chụp.',author:'NASA / Neil Armstrong',license:'NASA — phạm vi công cộng (Hoa Kỳ)',licenseUrl:'https://www.nasa.gov/nasa-brand-center/images-and-media/',source:'https://www.nasa.gov/wp-content/uploads/static/history/ap11ann/kippsphotos/apollo.html',remoteUrl:'https://images-assets.nasa.gov/image/as11-40-5903/as11-40-5903~medium.jpg',url:'./assets/history-media/apollo.jpg',eventIds:['e102'],periodIds:[]});
const hue = JSON.parse(await fs.readFile(path.join(root,'assets/photo-credit.json'),'utf8'));
await fs.copyFile(path.join(root,'assets/museum-editorial-source.jpg'),path.join(originals,'hue.jpg'));
manifest.items.push({id:'hue',title:hue.title,type:'image',kind:'Ảnh di sản đương đại',caption:hue.caption,author:hue.author,source:hue.sourceUrl,license:hue.license,licenseUrl:hue.licenseUrl,url:'./assets/history-media/hue.jpg',eventIds:['e80'],periodIds:['p7']});
// Preserve the complete frame; encode a bounded derivative for mobile devices.
const dimensions = JSON.parse(execFileSync('python',['-c',`from pathlib import Path
from PIL import Image, ImageOps
import json
root=Path(${JSON.stringify(originals)})
output=Path(${JSON.stringify(path.join(root,'assets/history-media'))})
sizes={}
for p in root.iterdir():
 if p.suffix.lower() in ('.jpg','.jpeg','.png'):
  with Image.open(p) as raw:
   img=ImageOps.exif_transpose(raw).convert('RGB')
   img.thumbnail((1120,1120))
   img.save(output/(p.stem+'.webp'),'WEBP',quality=83,method=6)
   sizes[p.stem]=list(img.size)
print(json.dumps(sizes))
`],{encoding:'utf8'}));
for (const item of manifest.items) {
  const local = path.join(root,item.url.replace(/^\.\//,''));
  const webp = local.replace(/\.(?:jpe?g|png)$/i,'.webp');
  item.url = item.url.replace(/\.(?:jpe?g|png)$/i,'.webp');
  item.bytes = (await fs.stat(webp)).size;
  [item.width,item.height] = dimensions[item.id];
  item.changes = 'Thu nhỏ theo tỷ lệ tối đa 1120 px, chuyển WebP; giữ đầy đủ khung ảnh. CSS có thể cắt khung hiển thị.';
}
await fs.writeFile(path.join(root,'assets/data/media-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(`Saved ${manifest.items.length} local image assets.`);
