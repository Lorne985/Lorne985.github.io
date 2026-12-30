// Derived month lengths from the Hong Kong Observatory Gregorian-Lunar
// conversion tables, https://www.hko.gov.hk/en/gts/time/conversion.htm
// Lunar 2000–2100. The last month reaches 2101-01-28, verified with ICU.
// Matching year codes are enforced in the SQL RPC.
const Lunar=(()=>{
  'use strict';
  const table={"start":"2000-02-05","first":2000,"years":[26928,86708,21168,42416,87458,22176,111959,47680,46224,108853,43344,21200,43732,43856,88745,23840,55888,119974,54432,51536,86756,21856,43856,88866,27936,59990,29264,25776,51573,51888,21920,44387,46736,95531,46368,45648,107702,42160,19120,21941,23248,46752,111906,55584,119383,53840,42320,84693,19296,23376,55971,60560,125224,59680,53856,42342,42352,21856,27988,30032,29840,59699,26928,86711,21168,42416,87461,22176,46672,95396,46240,108888,43344,21200,43734,43856,23200,47700,55888,54432,117075,51552,103655,21856,43856,88869,27936,59984,58532,26800,51576,19120,21936,44390,46752,29984,94804,46160,43184,84402,19120]};
  const dayMs=86400000,max=table.first+table.years.length-1;
  const names=['正','二','三','四','五','六','七','八','九','十','冬','腊'];
  const dayNames='初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十 廿一 廿二 廿三 廿四 廿五 廿六 廿七 廿八 廿九 三十'.split(' ');
  const day0=Date.parse(table.start+'T00:00:00Z');
  // No persistent objects for individual months or dates. 102 year offsets fit in 204 bytes.
  const offsets=new Uint16Array(table.years.length+1);
  function ones(n){let count=0;while(n){n&=n-1;count++;}return count;}
  table.years.forEach((code,i)=>{
    offsets[i+1]=offsets[i]+((code&15)?13:12)*29+ones(code>>4);
  });
  function months(year){
    const code=table.years[year-table.first];
    if(!code)return [];
    const leap=code&15,rows=[];
    for(let i=1;i<=12;i++)for(const extra of i===leap?[false,true]:[false]){
      rows.push({month:i,leap:extra,label:(extra?'闰':'')+names[i-1]+'月',days:29+((code>>(4+rows.length))&1)});
    }
    return rows;
  }
  function solar(date,year=date?.year){
    if(!date||!Number.isInteger(year)||!Number.isInteger(date.day)||!Number.isInteger(date.month)||typeof date.leap!=='boolean')return null;
    const code=table.years[year-table.first],leap=code&15;
    if(!code||date.month<1||date.month>12||(date.leap&&date.month!==leap))return null;
    const index=date.month-1+Number(date.leap||(leap>0&&date.month>leap));
    if(date.day<1||date.day>29+((code>>(4+index))&1))return null;
    const prior=29*index+ones((code>>4)&((1<<index)-1));
    return new Date(day0+(offsets[year-table.first]+prior+date.day-1)*dayMs).toISOString().slice(0,10);
  }
  function at(iso){
    const n=Date.parse(iso+'T00:00:00Z'),offset=(n-day0)/dayMs;
    if(!Number.isInteger(offset)||offset<0||offset>=offsets[offsets.length-1]||new Date(n).toISOString().slice(0,10)!==iso)return null;
    const idx=offsets.findIndex(v=>v>offset)-1,year=table.first+idx;
    let day=offset-offsets[idx]+1;
    for(const m of months(year)){
      if(day<=m.days)return {year,month:m.month,day,leap:m.leap};
      day-=m.days;
    }
    return null;
  }
  function next(birth,today){
    if(!solar(birth))return null;
    // In January and early February the previous lunar year may still be in progress.
    for(let year=Math.max(birth.year,Number(today.slice(0,4))-1);year<=max;year++){
      const candidate=solar(birth,year);
      if(candidate&&candidate>=today)return candidate;
    }
    return null;
  }
  function label(date){
    if(!solar(date))return '';
    return (date.leap?'闰':'')+names[date.month-1]+'月'+dayNames[date.day-1];
  }
  return {first:table.first,max,months,dayNames,solar,at,next,label};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Lunar;
