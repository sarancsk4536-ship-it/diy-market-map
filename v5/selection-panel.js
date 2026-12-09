/* V5.9.1: right-side list of the current map selection. No API calls. */
'use strict';
(() => {
  const aside=document.querySelector('aside.detail'), detail=$('detail');
  if(!aside||!detail||typeof updateMapCount!=='function'||typeof showDetail!=='function')return;
  if(aside.dataset.selectionPanel)return;
  aside.dataset.selectionPanel='591';aside.classList.add('selection-panel');
  aside.closest('main').classList.add('selection-layout');
  const heading=aside.querySelector('h2');heading.textContent='Объекты выборки';
  const controls=document.createElement('div');controls.id='spControls';
  controls.innerHTML='<div class="sp-tabs" role="group" aria-label="Тип объекта"><button type="button" data-sp-type="all">Все <span></span></button><button type="button" data-sp-type="diy">Конкуренты <span></span></button><button type="button" data-sp-type="build">Стройки <span></span></button><button type="button" data-sp-type="dns">DNS <span></span></button></div><input id="spSearch" type="search" placeholder="Название, адрес, специализация" aria-label="Поиск в текущей выборке"><p id="spScope" class="muted"></p>';
  const list=document.createElement('div');list.id='spList';list.setAttribute('aria-label','Список объектов');
  const pager=document.createElement('div');pager.id='spPager';pager.innerHTML='<button type="button" id="spPrev" aria-label="Предыдущая страница">←</button><span id="spPages"></span><button type="button" id="spNext" aria-label="Следующая страница">→</button>';
  const back=document.createElement('button');back.id='spBack';back.type='button';back.textContent='← К списку объектов';back.hidden=true;
  aside.insertBefore(controls,detail);aside.insertBefore(list,detail);aside.insertBefore(pager,detail);aside.insertBefore(back,detail);
  detail.hidden=true;
  const PAGE=40,collator=new Intl.Collator('ru',{numeric:true,sensitivity:'base'});
  const names={dns:'DNS',diy:'Конкурент',build:'Стройка'}, statusNames={unknown:'Не проверено',confirmed:'Подтверждено',closed:'Закрыт / завершён',wrong:'Неверная локация',irrelevant:'Не относится к DIY',duplicate:'Дубликат'};
  let type='all',preferredType='all',page=0,all=[],rows=[],counts={all:0,dns:0,diy:0,build:0},view='list',pending=false,searchTimer,scrollTop=0;
  const record=p=>typeof window.diySideCatalogue==='function'?window.diySideCatalogue(p.id):null;
  const titleOf=p=>p.name||names[p.type]||'Без названия';
  function verification(i,r){
    const p=P[i];if(p.type==='dns')return ['Внутренняя база','internal'];
    if(p.type==='diy'&&r&&reviewStatus(i)==='confirmed'){
      if(r.state==='new_candidate')return ['2ГИС · подтверждено каталогом','new'];
      if(r.state==='review')return ['2ГИС · нужна сверка','review'];
      return ['OSM + 2ГИС · актуализировано','matched'];
    }
    let s=typeof reviewStatus==='function'?reviewStatus(i):'unknown';
    if(p.type==='build'&&p.registry_status&&s==='confirmed')return ['Реестр · '+(p.registry_snapshot||'актуальность по источнику'),'verified'];
    return [s==='unknown'?'OSM · не проверено':(statusNames[s]||s),s==='confirmed'?'verified':'unknown'];
  }
  function entry(i){
    const p=P[i],r=record(p),[status,kind]=verification(i,r);
    const addr=[p.city,r?.address||p.address].filter(Boolean).join(' · ')||p.geo_region||'Адрес не указан';
    const extra=p.type==='build'&&typeof buildKind==='function'?buildKinds[buildKind(i)]?.[0]:p.type==='diy'?(r?.rubric_names||[]).slice(0,3).join(' · ')||p.segment:'';
    const facts=r?[r.floor!=null&&r.floor!==''?'Этаж: '+r.floor:'',r.parking_capacity_known!=null?'Парковка: '+F(r.parking_capacity_known)+' мест':''].filter(Boolean).join(' · '):'';
    return `<button type="button" class="sp-item${selected===i?' sp-selected':''}" data-sp-point="${i}"><span class="sp-item-top"><i class="sp-dot ${E(p.type)}"></i><strong>${E(titleOf(p))}</strong></span><span class="sp-address">${E(addr)}</span>${extra?`<span class="sp-extra">${E(extra)}</span>`:''}${facts?`<span class="sp-extra">${E(facts)}</span>`:''}<span class="sp-status ${kind}">${E(status)}</span></button>`;
  }
  function setView(next){view=next;const isList=next==='list';heading.textContent=isList?'Объекты выборки':'Карточка объекта';controls.hidden=list.hidden=pager.hidden=!isList;back.hidden=detail.hidden=isList;if(isList)list.scrollTop=scrollTop;else detail.scrollTop=0;}
  function render(){
    const pages=Math.max(1,Math.ceil(rows.length/PAGE));page=Math.min(page,pages-1);const start=page*PAGE,end=Math.min(start+PAGE,rows.length);
    $('spScope').textContent=(typeof activeMapScope==='function'&&activeMapScope()==='catchments'?'В радиусе выбранных DNS':'Выбранная территория')+' · '+F(rows.length)+' объектов';
    for(const b of controls.querySelectorAll('[data-sp-type]')){const t=b.dataset.spType;b.classList.toggle('active',type===t);b.setAttribute('aria-pressed',String(type===t));b.querySelector('span').textContent=F(counts[t]);b.disabled=t!=='all'&&!counts[t];}
    list.innerHTML=rows.length?rows.slice(start,end).map(entry).join(''):!D?'<div class="sp-empty">Загрузка базы карты…</div>':'<div class="sp-empty"><strong>Нет объектов по фильтрам</strong><p>Проверьте выбранные слои, регион и параметры выборки.</p></div>';
    $('spPages').textContent=rows.length?F(start+1)+'–'+F(end)+' из '+F(rows.length):'0 объектов';$('spPrev').disabled=page===0;$('spNext').disabled=page>=pages-1;list.scrollTop=0;
  }
  function searchRows(){
    const q=normalize($('spSearch').value);rows=all.filter(i=>{const p=P[i];if(type!=='all'&&p.type!==type)return false;if(!q)return true;const r=record(p);return normalize([p.name,p.brand,p.address,p.city,p.geo_region,p.segment,p.id,r?.name,r?.address,...(r?.rubric_names||[])].join(' ')).includes(q);});render();
  }
  function refresh(){
    all=[];counts={all:0,dns:0,diy:0,build:0};
    for(const i of visible){const p=P[i];if(!p||!Object.hasOwn(names,p.type)||!layerVisible(i))continue;all.push(i);counts[p.type]++;}
    counts.all=all.length;
    // Alphabetical ordering; use stable point indices to break ties.
    all.sort((a,b)=>collator.compare(titleOf(P[a]),titleOf(P[b]))||a-b);
    const available=['diy','build','dns'].filter(t=>counts[t]);
    type=available.length===1?available[0]:(preferredType!=='all'&&counts[preferredType]?preferredType:'all');
    page=0;scrollTop=0;searchRows();setView('list');
  }
  const oldCount=updateMapCount;updateMapCount=function(...args){const result=oldCount.apply(this,args);if(!pending){pending=true;queueMicrotask(()=>{pending=false;refresh();});}return result;};
  const oldDetail=showDetail;showDetail=function(i,focus=true){if(!P[i])return;const wasList=view==='list';if(wasList)scrollTop=list.scrollTop;const result=oldDetail.call(this,i,focus);if(!pending)setView('detail');return result;};
  controls.addEventListener('click',e=>{const b=e.target.closest('[data-sp-type]');if(!b||b.disabled)return;preferredType=type=b.dataset.spType;page=0;searchRows();});
  $('spSearch').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{page=0;searchRows();},140);});
  list.addEventListener('click',e=>{const b=e.target.closest('[data-sp-point]');if(!b)return;const i=+b.dataset.spPoint;if(P[i]&&visible.includes(i)&&layerVisible(i))showDetail(i,true);});
  $('spPrev').onclick=()=>{page=Math.max(0,page-1);render();};$('spNext').onclick=()=>{page++;render();};
  back.onclick=()=>{const y=scrollTop;render();setView('list');list.scrollTop=y;};
  // The legacy map writes clustered point lists directly into the detail card.
  new MutationObserver(()=>{if(!pending&&view==='list'&&detail.querySelector('h3')?.textContent==='Объекты в группе'){scrollTop=list.scrollTop;setView('detail');}}).observe(detail,{childList:true});
  const version=document.querySelector('header .version');if(version){const base=version.textContent;version.textContent=base;version.title='Обновление интерфейса; исходная версия данных сохранена';}
  refresh();
})();
