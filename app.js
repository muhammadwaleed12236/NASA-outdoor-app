// ------- State -------
let state = {
  lat: 24.8607, lon: 67.0011, label: "Pick a place",
  dateISO: new Date().toISOString().slice(0,10),
  windowDays: 7, unitsC: true, windUnit: "mps",
  thrHot: 32.2, thrCold: 0, thrWind: 8, thrWet: 10, thrHI: 38,
  sample: [],
  charts: { bar: null, line: null, hist: null }
};

// ------- Helpers -------
const $  = (q) => document.querySelector(q);
const $$ = (q) => document.querySelectorAll(q);

function setProgress(v, show=true){
  const wrap = $("#progress-wrap"), bar = $("#progress-bar");
  if(show){ wrap.style.display="block"; bar.style.width=`${v}%`; }
  else { wrap.style.display="none"; bar.style.width="0%"; }
}
function doy(date){ const start=new Date(date.getFullYear(),0,0); return Math.floor((date-start)/86400000); }
function parseYMD(yyyymmdd){ const y=+yyyymmdd.slice(0,4), m=+yyyymmdd.slice(4,6)-1, d=+yyyymmdd.slice(6,8); return new Date(y,m,d); }
function wrapDiff(a,b){ let d=a-b; if(d>182) d-=365; if(d<-182) d+=365; return d; }
function heatIndexC(Tc,RH){
  const Tf = Tc*9/5+32;
  const x = -42.379 + 2.04901523*Tf + 10.14333127*RH
            - 0.22475541*Tf*RH - 0.00683783*Tf*Tf - 0.05481717*RH*RH
            + 0.00122874*Tf*Tf*RH + 0.00085282*Tf*RH*RH - 0.00000199*Tf*Tf*RH*RH;
  return (x-32)*5/9;
}
function toCSV(rows){
  const header = ["date","tmax_C","tmin_C","wind_mps","precip_mm","rh_pct","heatindex_C"];
  const body = rows.map(r => [r.date,r.tmax,r.tmin,r.wind,r.precip,r.rh,(r.hi!=null? r.hi.toFixed(2):"")].join(",")).join("\n");
  return header.join(",")+"\n"+body;
}
function downloadBlob(content,name,type){
  const blob = new Blob([content],{type}); const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url);
}

// Nominatim geocoding & typeahead
let debounceTimer;
$("#inp-city").addEventListener("input", () => {
  clearTimeout(debounceTimer);
  const q = $("#inp-city").value.trim();
  if(!q){ $("#srch-list").classList.add("d-none"); $("#srch-list").innerHTML=""; return; }
  debounceTimer = setTimeout(()=> findSuggestions(q), 300);
});

async function findSuggestions(q){
  try{
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=8&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { "Accept":"application/json", "User-Agent":"nasa-weather-likelihood-demo" }});
    if(!res.ok) throw new Error("Geocoding failed");
    const arr = await res.json();
    const list = $("#srch-list"); list.innerHTML="";
    if(!arr.length){ list.classList.add("d-none"); return; }
    arr.forEach(item=>{
      const a = document.createElement("button");
      a.type="button";
      a.className="list-group-item list-group-item-action";
      a.textContent = item.display_name;
      a.addEventListener("click", ()=>{
        state.lat=+item.lat; state.lon=+item.lon; state.label=item.display_name;
        $("#inp-lat").value = state.lat.toFixed(4);
        $("#inp-lon").value = state.lon.toFixed(4);
        $("#lbl-place").textContent = state.label;
        marker.setLatLng([state.lat, state.lon]); map.setView([state.lat, state.lon], 6);
        list.classList.add("d-none"); list.innerHTML="";
      });
      list.appendChild(a);
    });
    list.classList.remove("d-none");
  }catch(e){
    console.warn(e);
  }
}

// ------- UI init -------
(function initUI(){
  $("#inp-lat").value = state.lat;
  $("#inp-lon").value = state.lon;
  $("#inp-date").value = state.dateISO;
  $("#lbl-place").textContent = state.label;

  $("#lbl-hot").textContent  = state.thrHot.toFixed(1);
  $("#lbl-cold").textContent = state.thrCold.toFixed(1);
  $("#lbl-wind").textContent = state.thrWind.toFixed(1);
  $("#lbl-wet").textContent  = state.thrWet.toFixed(0);
  $("#lbl-hi").textContent   = state.thrHI.toFixed(1);
})();

// ------- Map (Leaflet + NASA GIBS) -------
let marker, map = L.map('map', { center:[state.lat,state.lon], zoom:5 });
const gibs = L.tileLayer(
  "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief/default/2013-07-09/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg",
  { attribution:"NASA GIBS", maxZoom:8 }
).addTo(map);
const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution:"© OSM" });
gibs.on("tileerror", ()=>{ if(!map.hasLayer(osm)) osm.addTo(map); });

marker = L.marker([state.lat,state.lon], { draggable:true }).addTo(map);
marker.on("dragend", e=>{
  const p = e.target.getLatLng();
  state.lat=+p.lat; state.lon=+p.lng;
  $("#inp-lat").value = state.lat.toFixed(4);
  $("#inp-lon").value = state.lon.toFixed(4);
});
map.on("click", e=>{
  state.lat=+e.latlng.lat; state.lon=+e.latlng.lng;
  marker.setLatLng([state.lat,state.lon]);
  $("#inp-lat").value = state.lat.toFixed(4);
  $("#inp-lon").value = state.lon.toFixed(4);
});

// ------- Events -------
$("#btn-theme").addEventListener("click", ()=>{
  const html=document.documentElement;
  html.dataset.bsTheme = (html.dataset.bsTheme==="dark" ? "light" : "dark");
});
$("#chk-units").addEventListener("change", (e)=>{ state.unitsC=!!e.target.checked; $("#lbl-units").textContent=state.unitsC?"°C":"°F"; });
$("#sel-wind").addEventListener("change", (e)=> state.windUnit=e.target.value);

$("#inp-lat").addEventListener("input", e=>{ state.lat=+e.target.value; marker.setLatLng([state.lat,state.lon]); });
$("#inp-lon").addEventListener("input", e=>{ state.lon=+e.target.value; marker.setLatLng([state.lat,state.lon]); });
$("#inp-window").addEventListener("input", e=> state.windowDays=+e.target.value);
$("#inp-date").addEventListener("input", e=> state.dateISO=e.target.value);

$("#rng-hot").addEventListener("input", e=>{ state.thrHot=+e.target.value; $("#lbl-hot").textContent=state.thrHot.toFixed(1); });
$("#rng-cold").addEventListener("input", e=>{ state.thrCold=+e.target.value; $("#lbl-cold").textContent=state.thrCold.toFixed(1); });
$("#rng-wind").addEventListener("input", e=>{ state.thrWind=+e.target.value; $("#lbl-wind").textContent=state.thrWind.toFixed(1); });
$("#rng-wet").addEventListener("input", e=>{ state.thrWet=+e.target.value; $("#lbl-wet").textContent=state.thrWet.toFixed(0); });
$("#rng-hi").addEventListener("input", e=>{ state.thrHI=+e.target.value; $("#lbl-hi").textContent=state.thrHI.toFixed(1); });

$$(".badge[data-preset]").forEach(b=>{
  b.addEventListener("click", e=>{
    const k=e.target.dataset.preset;
    if(k==="heat"){ state.thrHot=35; state.thrHI=40; }
    else if(k==="rain"){ state.thrWet=20; }
    else if(k==="wind"){ state.thrWind=10; }
    else if(k==="cold"){ state.thrCold=-5; }
    else { state.thrHot=32.2; state.thrCold=0; state.thrWind=8; state.thrWet=10; state.thrHI=38; }
    $("#rng-hot").value=state.thrHot; $("#lbl-hot").textContent=state.thrHot.toFixed(1);
    $("#rng-cold").value=state.thrCold; $("#lbl-cold").textContent=state.thrCold.toFixed(1);
    $("#rng-wind").value=state.thrWind; $("#lbl-wind").textContent=state.thrWind.toFixed(1);
    $("#rng-wet").value=state.thrWet; $("#lbl-wet").textContent=state.thrWet.toFixed(0);
    $("#rng-hi").value=state.thrHI; $("#lbl-hi").textContent=state.thrHI.toFixed(1);
  });
});

$("#btn-run").addEventListener("click", runCompute);
$("#btn-run-2").addEventListener("click", runCompute);
$("#btn-reset").addEventListener("click", ()=>{ state.sample=[]; updateStats(); destroyCharts(); });

// Tabs
$("#tablist").addEventListener("click", (e)=>{
  if(e.target.tagName!=="BUTTON") return;
  $$("#tablist .nav-link").forEach(x=>x.classList.remove("active"));
  e.target.classList.add("active");
  const tgt=e.target.dataset.target;
  ["tab-prob","tab-trend","tab-hist"].forEach(id=> $("#"+id).classList.toggle("d-none", id!==tgt));
});

// Downloads
$("#dl-csv").addEventListener("click", ()=> state.sample.length && downloadBlob(toCSV(state.sample),"nasa_power_sample.csv","text/csv"));
$("#dl-json").addEventListener("click", ()=> state.sample.length && downloadBlob(JSON.stringify(state.sample,null,2),"nasa_power_sample.json","application/json"));
$("#dl-bar").addEventListener("click", ()=> saveCanvasPNG(document.getElementById("chart-bar"),"probabilities.png"));
$("#dl-line").addEventListener("click", ()=> saveCanvasPNG(document.getElementById("chart-line"),"trends.png"));
$("#dl-hist").addEventListener("click", ()=> saveCanvasPNG(document.getElementById("chart-hist"),"tmax_hist.png"));
function saveCanvasPNG(canvas,name){ if(!canvas) return; const url=canvas.toDataURL("image/png"); const a=document.createElement("a"); a.href=url; a.download=name; a.click(); }

// ------- Core: NASA POWER fetch + compute -------
async function runCompute(){
  try{
    setProgress(10);
    const vars=["T2M_MAX","T2M_MIN","WS10M","PRECTOTCORR","RH2M"];
    const start="19810101";
    const end=new Date().toISOString().slice(0,10).replaceAll("-","");
    const url=`https://power.larc.nasa.gov/api/temporal/daily/point?parameters=${vars.join(",")}&community=SB&longitude=${state.lon}&latitude=${state.lat}&start=${start}&end=${end}&format=JSON`;
    const res=await fetch(url,{ headers:{ Accept:"application/json" }});
    if(!res.ok) throw new Error("POWER API error "+res.status);
    setProgress(55);
    const data=await res.json();

    const dkeys=Object.keys(data.properties.parameter[vars[0]]||{});
    const rows=dkeys.map(d=>({
      date:d,
      tmax:data.properties.parameter.T2M_MAX?.[d]??null,
      tmin:data.properties.parameter.T2M_MIN?.[d]??null,
      wind:data.properties.parameter.WS10M?.[d]??null,
      precip:data.properties.parameter.PRECTOTCORR?.[d]??null,
      rh:data.properties.parameter.RH2M?.[d]??null
    }));

    const targetDOY=doy(new Date(state.dateISO));
    const filtered=rows.filter(r=>{
      const dy=doy(parseYMD(r.date));
      return Math.abs(wrapDiff(dy,targetDOY))<=state.windowDays;
    });

    filtered.forEach(r=>{
      r.hi=(r.tmax!=null && r.rh!=null) ? heatIndexC(r.tmax,r.rh) : null;
    });

    state.sample=filtered;

    updateStats();
    drawBar();
    drawLine();
    drawHist();

    setProgress(100);
  }catch(err){
    alert(err.message);
  }finally{
    setTimeout(()=> setProgress(0,false),700);
  }
}

// ------- Stats & Charts -------
function percent(k,n){ if(n<=0) return "0.0%"; return (Math.round((k/n)*1000)/10).toFixed(1)+"%"; }
function updateStats(){
  const s=state.sample, n=s.length||1;
  const hot = s.filter(r=> r.tmax!=null && r.tmax>=state.thrHot).length;
  const cold= s.filter(r=> r.tmin!=null && r.tmin<=state.thrCold).length;
  const wind= s.filter(r=> r.wind!=null && r.wind>=state.thrWind).length;
  const wet = s.filter(r=> r.precip!=null && r.precip>=state.thrWet).length;
  const hii = s.filter(r=> r.hi!=null && r.hi>=state.thrHI).length;
  $("#v-hot").textContent  = percent(hot,n);
  $("#v-cold").textContent = percent(cold,n);
  $("#v-wind").textContent = percent(wind,n);
  $("#v-wet").textContent  = percent(wet,n);
  $("#v-hi").textContent   = percent(hii,n);
}
function destroyCharts(){
  for(const k of ["bar","line","hist"]){
    if(state.charts[k]){ state.charts[k].destroy(); state.charts[k]=null; }
  }
}
function drawBar(){
  const s=state.sample, n=s.length||1;
  const hot = s.filter(r=> r.tmax!=null && r.tmax>=state.thrHot).length;
  const cold= s.filter(r=> r.tmin!=null && r.tmin<=state.thrCold).length;
  const wind= s.filter(r=> r.wind!=null && r.wind>=state.thrWind).length;
  const wet = s.filter(r=> r.precip!=null && r.precip>=state.thrWet).length;
  const hii = s.filter(r=> r.hi!=null && r.hi>=state.thrHI).length;
  const v = (x)=> Math.round((x/n)*1000)/10;

  if(state.charts.bar) state.charts.bar.destroy();
  state.charts.bar = new Chart(document.getElementById("chart-bar"),{
    type:"bar",
    data:{ labels:["Very Hot","Very Cold","Very Windy","Very Wet","Uncomfortable"],
      datasets:[{ data:[v(hot),v(cold),v(wind),v(wet),v(hii)] }] },
    options:{ responsive:true, plugins:{ legend:{display:false}},
              scales:{ y:{ suggestedMax:100, ticks:{ callback:v=>v+"%" } } } }
  });
}
function drawLine(){
  const s=state.sample, buckets={};
  s.forEach(r=>{
    const y=+r.date.slice(0,4), dec=Math.floor(y/10)*10;
    (buckets[dec] ||= { n:0, hot:0,cold:0,wind:0,wet:0,hi:0 }).n++;
    if(r.tmax!=null && r.tmax>=state.thrHot) buckets[dec].hot++;
    if(r.tmin!=null && r.tmin<=state.thrCold) buckets[dec].cold++;
    if(r.wind!=null && r.wind>=state.thrWind) buckets[dec].wind++;
    if(r.precip!=null && r.precip>=state.thrWet) buckets[dec].wet++;
    if(r.hi!=null && r.hi>=state.thrHI) buckets[dec].hi++;
  });
  const labels=Object.keys(buckets).sort();
  const mk=k=> labels.map(d=> +(buckets[d][k]/buckets[d].n*100).toFixed(1));

  if(state.charts.line) state.charts.line.destroy();
  state.charts.line = new Chart(document.getElementById("chart-line"),{
    type:"line",
    data:{ labels, datasets:[
      { label:"Very Hot", data:mk("hot") },
      { label:"Very Cold", data:mk("cold") },
      { label:"Very Windy", data:mk("wind") },
      { label:"Very Wet", data:mk("wet") },
      { label:"Uncomfortable", data:mk("hi") },
    ]},
    options:{ responsive:true, plugins:{ legend:{ position:"bottom" } },
              scales:{ y:{ suggestedMax:100, ticks:{ callback:v=>v+"%" } } } }
  });
}
function drawHist(){
  const tmax=state.sample.map(r=>r.tmax).filter(x=>x!=null);
  if(!tmax.length){ if(state.charts.hist){ state.charts.hist.destroy(); state.charts.hist=null; } return; }
  const min=Math.floor(Math.min(...tmax)), max=Math.ceil(Math.max(...tmax)), bin=2;
  const bins=[]; for(let v=min; v<=max; v+=bin) bins.push({label:`${v}-${v+bin}`, count:0});
  tmax.forEach(t=>{ const i=Math.min(bins.length-1, Math.floor((t-min)/bin)); bins[i].count++; });

  if(state.charts.hist) state.charts.hist.destroy();
  state.charts.hist = new Chart(document.getElementById("chart-hist"),{
    type:"bar",
    data:{ labels:bins.map(b=>b.label), datasets:[{ data:bins.map(b=>b.count) }] },
    options:{ responsive:true, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true } } }
  });
}
