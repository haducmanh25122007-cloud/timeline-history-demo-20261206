// Bucket by local calendar day, including today, even across DST changes.
export function activityWindow(attempts, days, now = new Date()) {
  const start = new Date(now);
  start.setHours(0,0,0,0);
  if (days) start.setDate(start.getDate()-days+1);
  const includes = time => !time ? !days : Date.parse(time) <= +now && (!days || Date.parse(time) >= +start);
  const rows = attempts.filter(r => includes(r.time));
  const dates = rows.filter(r => r.time).map(r => new Date(r.time));
  if (!dates.length) return {rows, bins:[], includes};
  const day = d => Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) / 86400000;
  const first = days ? day(start) : Math.min(...dates.map(day));
  const last = days ? day(now) : Math.max(...dates.map(day));
  const step = Math.ceil((last-first+1)/7);
  const label = n => new Date(n*86400000).toLocaleDateString('vi-VN',{timeZone:'UTC',day:'2-digit',month:'2-digit',...(last-first>=365 ? {year:'2-digit'} : {})});
  const bins = [];
  for(let i=first;i<=last;i+=step) {
    bins.push({label:label(i)+(step>1?' – '+label(Math.min(i+step-1,last)):''),count:0});
  }
  dates.forEach(d => bins[Math.floor((day(d)-first)/step)].count++);
  return {rows,bins,includes};
}
