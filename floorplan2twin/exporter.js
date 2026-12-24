/* Floorplan2Twin V1 — Single-File 3D Dashboard Exporter, Lovelace YAML & JSON Blueprint (window.F2T.Exporter) */
(function (global) {
  'use strict';

  var F2T = (global.F2T = global.F2T || {});

  var cachedSources = {
    renderer3d: null,
    ha_connector: null,
    loaded: false
  };

  function safeJsonForScript(obj) {
    return JSON.stringify(obj)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }

  function safeJsForScript(src) {
    return String(src || '').replace(/<\/script/gi, '<\\/script');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function preloadSources() {
    if (global.__F2T_BUNDLE_SOURCES__ && global.__F2T_BUNDLE_SOURCES__.renderer3d && global.__F2T_BUNDLE_SOURCES__.ha_connector) {
      cachedSources.renderer3d = global.__F2T_BUNDLE_SOURCES__.renderer3d;
      cachedSources.ha_connector = global.__F2T_BUNDLE_SOURCES__.ha_connector;
      cachedSources.loaded = true;
      return Promise.resolve(true);
    }
    if (cachedSources.loaded && cachedSources.renderer3d && cachedSources.ha_connector) {
      return Promise.resolve(true);
    }
    if (typeof fetch !== 'function' || (global.location && global.location.protocol === 'file:')) {
      return Promise.resolve(false);
    }
    return Promise.all([
      fetch('./renderer3d.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; }),
      fetch('./ha_connector.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      if (res[0] && res[1]) {
        cachedSources.renderer3d = res[0];
        cachedSources.ha_connector = res[1];
        cachedSources.loaded = true;
        return true;
      }
      return false;
    });
  }

  /* Self-contained geometry & demo-state prelude embedded in every standalone export
     so exported dashboards boot immediately with active glowing lights, realistic
     room temperatures, active mmWave radar detection, and working live controls. */
  function getStandalonePrelude() {
    return [
      '(function(g){',
      'var F=g.F2T=g.F2T||{};',
      'F.computeArea=function(p){if(!Array.isArray(p)||p.length<3)return 0;var s=0;for(var i=0;i<p.length;i++){var a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1];}return Math.abs(s)*0.5;};',
      'F.cloneProject=function(p){return p?JSON.parse(JSON.stringify(p)):null;};',
      'F.pointInPolygon2D=function(px,py,poly){if(!Array.isArray(poly)||poly.length<3)return false;var inside=false;for(var i=0,j=poly.length-1;i<poly.length;j=i++){var xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];var hit=((yi>py)!==(yj>py))&&(px<((xj-xi)*(py-yi))/((yj-yi)||1e-9)+xi);if(hit)inside=!inside;}return inside;};',
      'F.evaluateRadar=function(dev,person){if(!dev||!person||!person.active)return{detected:false,distance_m:0};var dx=person.x-dev.x,dy=person.y-dev.y,dist=Math.hypot(dx,dy);var range=Number(dev.range_m)>0?Number(dev.range_m):3.8,fov=Number(dev.fov_deg)>0?Number(dev.fov_deg):60,yaw=Number(dev.yaw_deg)||0;var devZ=dev.z!=null?Number(dev.z):1.4,pZ=(person.z!=null?Number(person.z):0)+0.9;if(Math.abs(pZ-devZ)>1.65)return{detected:false,distance_m:Number(dist.toFixed(2))};if(dist>range)return{detected:false,distance_m:Number(dist.toFixed(2))};if(dist<0.25)return{detected:true,distance_m:Number(dist.toFixed(2))};var ang=(Math.atan2(dy,dx)*180)/Math.PI,diff=((ang-yaw+540)%360)-180;return{detected:Math.abs(diff)<=fov*0.5,distance_m:Number(dist.toFixed(2))};};',
      'var DEMO_TEMP={living:{c:21.4,t:21.5},kitchen:{c:22.3,t:21.0},dining:{c:21.1,t:21.0},hallway:{c:19.6,t:19.5},hall:{c:19.6,t:19.5},office:{c:18.8,t:20.5},bedroom:{c:17.6,t:18.0},bath:{c:23.2,t:23.0},balcony:{c:15.2,t:16.0}};',
      'function pickPerson(proj){var rooms=(proj&&proj.rooms)||[],devs=(proj&&proj.devices)||[];var rad=devs.find(function(d){return d.kind==="radar";});if(rad){var a=((Number(rad.yaw_deg)||0)*Math.PI)/180,d=Math.min((Number(rad.range_m)||3.5)*0.52,2.0);var px=Number((rad.x+Math.cos(a)*d).toFixed(2)),py=Number((rad.y+Math.sin(a)*d).toFixed(2)),pz=0;for(var i=0;i<rooms.length;i++){if(F.pointInPolygon2D(px,py,rooms[i].poly)){var rz=Number(rooms[i].floor_z)||0;if(Math.abs((rz+0.9)-(rad.z!=null?rad.z:1.4))<=1.65){pz=rz;break;}}}return{active:true,x:px,y:py,z:pz};}if(rooms.length&&Array.isArray(rooms[0].poly)&&rooms[0].poly.length){var sx=0,sy=0;for(var k=0;k<rooms[0].poly.length;k++){sx+=rooms[0].poly[k][0];sy+=rooms[0].poly[k][1];}return{active:true,x:Number((sx/rooms[0].poly.length).toFixed(2)),y:Number((sy/rooms[0].poly.length).toFixed(2)),z:Number(rooms[0].floor_z)||0};}return{active:true,x:5.5,y:2.0,z:0};}',
      'F.createDemoState=function(proj){var person=pickPerson(proj),entities={},rooms=(proj&&proj.rooms)||[],devs=(proj&&proj.devices)||[];rooms.forEach(function(r,idx){var e=r.entities||{};var on=r.kind==="living"||r.kind==="dining"||r.kind==="kitchen"||idx===0;var lId=e.light||("light."+r.id);entities[lId]={state:on?"on":"off",brightness:on?220:0,friendly_name:r.name+" Light"};var bt=DEMO_TEMP[r.kind]||{c:20.5,t:21.0};var cur=Number((bt.c+((idx%3)-1)*0.2).toFixed(1)),tgt=Number(bt.t.toFixed(1)),heat=cur<tgt-0.1;if(e.climate){entities[e.climate]={state:heat?"heat":"auto",current_temp:cur,target_temp:tgt,hvac_action:heat?"heating":"idle",_base_temp:cur,friendly_name:r.name+" Climate"};}if(e.temp){entities[e.temp]={state:cur.toFixed(1),value:cur,unit:"\\u00b0C",device_class:"temperature",_base_temp:cur,friendly_name:r.name+" Temperature"};}});var spk=false;devs.forEach(function(d){if(!d.entity)return;if(d.kind==="radar"){var res=F.evaluateRadar(d,person);entities[d.entity]={state:res.detected?"on":"off",distance_m:res.distance_m,device_class:"occupancy",friendly_name:d.label};}else if(d.kind==="speaker"){var pl=!spk;spk=true;entities[d.entity]={state:pl?"playing":"idle",volume:pl?0.35:0.25,media_title:pl?"Nordic Ambient Radio":"",friendly_name:d.label};}else if(d.kind==="sensor"){if(!entities[d.entity])entities[d.entity]={state:"off",device_class:d.entity.indexOf("door")!==-1?"door":"motion",friendly_name:d.label};}else if(d.kind==="washer"){entities[d.entity]={state:"4.2",value:4.2,unit:"W",device_class:"power",friendly_name:d.label};}else if(d.kind==="light"){if(!entities[d.entity])entities[d.entity]={state:"on",brightness:210,friendly_name:d.label};}else if(d.kind==="thermostat"){if(!entities[d.entity])entities[d.entity]={state:"heat",current_temp:20.6,target_temp:21.0,hvac_action:"heating",_base_temp:20.6,friendly_name:d.label};}});if(!entities["binary_sensor.front_door"])entities["binary_sensor.front_door"]={state:"off",device_class:"door",friendly_name:"Front Door"};return{mode:"demo",connected:true,ambientOffsetC:0,person:person,entities:entities};};',
      '})(window);'
    ].join('');
  }

  /* Compact self-contained fallback 3D isometric engine + HA WebSocket runtime
     used ONLY if exporter runs directly from file://index.html without serve.py or bundler. */
  function getCompactFallbackEngine() {
    return [
      '(function(g){',
      'var F=g.F2T=g.F2T||{};',
      'function HAConnector(o){this.o=o||{};this.state={mode:"demo",connected:true,ambientOffsetC:0,person:{active:true,x:3,y:3,z:0},entities:{}};this.ws=null;}',
      'HAConnector.prototype.setProject=function(p){this.proj=p;this.state=F.createDemoState(p);this._emit();};',
      'HAConnector.prototype.getState=function(){return this.state;};',
      'HAConnector.prototype.toggleRoomLight=function(p,id){var r=(p.rooms||[]).find(function(x){return x.id===id;});if(!r)return;var eid=(r.entities&&r.entities.light)||("light."+r.id);var cur=this.state.entities[eid]||{state:"off",brightness:0};var on=cur.state!=="on";this.state.entities[eid]={state:on?"on":"off",brightness:on?220:0,friendly_name:r.name+" Light"};this._emit();};',
      'HAConnector.prototype.setAmbientTempOffset=function(d){this.state.ambientOffsetC=Number(d)||0;this._emit();};',
      'HAConnector.prototype.toggleDoor=function(){var e=this.state.entities["binary_sensor.front_door"]||{state:"off",device_class:"door"};e.state=e.state==="on"?"off":"on";this.state.entities["binary_sensor.front_door"]=e;this._emit();};',
      'HAConnector.prototype.toggleMusic=function(){var ks=Object.keys(this.state.entities).filter(function(k){return k.indexOf("media_player.")===0;});var any=ks.some(function(k){return this.state.entities[k].state==="playing";},this);ks.forEach(function(k){this.state.entities[k].state=any?"idle":"playing";},this);this._emit();};',
      'HAConnector.prototype.setPersonPosition=function(p,x,y){this.state.person={active:true,x:x,y:y,z:(this.state.person&&this.state.person.z)||0};(p.devices||[]).forEach(function(d){if(d.kind==="radar"&&d.entity){var r=F.evaluateRadar(d,this.state.person);this.state.entities[d.entity]={state:r.detected?"on":"off",distance_m:r.distance_m};}},this);this._emit();};',
      'HAConnector.prototype.connectHA=function(url,token){this.disconnectHA();var self=this;var wsUrl=url.replace(/^http/i,"ws").replace(/\\/+$/,"")+"/api/websocket";try{this.ws=new WebSocket(wsUrl);this._status({mode:"ha",connected:false,message:"Connecting..."});this.ws.onmessage=function(ev){var m=JSON.parse(ev.data);if(m.type==="auth_required"){self.ws.send(JSON.stringify({type:"auth",access_token:token}));}else if(m.type==="auth_ok"){self._status({mode:"ha",connected:true,message:"Connected to HA (Read-Only)"});self.ws.send(JSON.stringify({id:1,type:"get_states"}));}};this.ws.onerror=function(){self._status({mode:"ha",connected:false,error:true,message:"WebSocket error"});};}catch(e){this._status({mode:"ha",connected:false,error:true,message:String(e)});}};',
      'HAConnector.prototype.disconnectHA=function(){if(this.ws){try{this.ws.close();}catch(e){}this.ws=null;}if(this.proj){this.state=F.createDemoState(this.proj);this._emit();}this._status({mode:"demo",connected:true,message:"Demo Mode"});};',
      'HAConnector.prototype._emit=function(){if(this.o.onStateChange)this.o.onStateChange(this.state);};',
      'HAConnector.prototype._status=function(s){if(this.o.onStatus)this.o.onStatus(s);};',
      'F.HAConnector=HAConnector;',
      'function Renderer3D(c){this.c=c;this.ctx=c.getContext("2d");this.yaw=0.68;this.pitch=0.62;this.zoom=34;this.xray="architecture";this.theme="dark";this.floorFilter="all";this.auto=false;this.proj=null;this.state=null;this.cbs=[];var self=this,drag=null;c.addEventListener("pointerdown",function(e){drag={x:e.clientX,y:e.clientY,yaw:self.yaw,pitch:self.pitch,m:0};});window.addEventListener("pointermove",function(e){if(!drag)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);self.yaw=drag.yaw+dx*0.008;self.pitch=Math.max(0.25,Math.min(1.45,drag.pitch+dy*0.007));});window.addEventListener("pointerup",function(){drag=null;});c.addEventListener("wheel",function(e){e.preventDefault();self.zoom=Math.max(14,Math.min(90,self.zoom*(e.deltaY<0?1.1:0.91)));},{passive:false});}',
      'Renderer3D.prototype.setProject=function(p){this.proj=p;this.renderOnce();};',
      'Renderer3D.prototype.setState=function(s){this.state=s;this.renderOnce();};',
      'Renderer3D.prototype.setXRay=function(m){this.xray=m;this.renderOnce();};',
      'Renderer3D.prototype.setTheme=function(t){this.theme=t;this.renderOnce();};',
      'Renderer3D.prototype.setFloorFilter=function(f){this.floorFilter=f||"all";this.renderOnce();};',
      'Renderer3D.prototype.setCameraPreset=function(n){if(n==="top"){this.pitch=1.42;}else if(n==="cutaway"){this.yaw=0.35;this.pitch=0.45;}else{this.yaw=0.68;this.pitch=0.62;}this.renderOnce();};',
      'Renderer3D.prototype.setAutoOrbit=function(b){this.auto=!!b;};',
      'Renderer3D.prototype.setSelectedRoom=function(id){this.sel=id;};',
      'Renderer3D.prototype.onRoomClick=function(cb){this.cbs.push(cb);};',
      'Renderer3D.prototype.onPersonDrag=function(){};',
      'Renderer3D.prototype.captureSnapshotDataURL=function(){return this.c.toDataURL("image/png");};',
      'Renderer3D.prototype.resize=function(){var r=this.c.getBoundingClientRect(),d=window.devicePixelRatio||1;this.w=r.width||640;this.h=r.height||480;this.c.width=Math.round(this.w*d);this.c.height=Math.round(this.h*d);this.ctx.setTransform(d,0,0,d,0,0);this.renderOnce();};',
      'Renderer3D.prototype.start=function(){var self=this;function loop(){if(self.auto)self.yaw+=0.004;self.renderOnce();self._raf=requestAnimationFrame(loop);}this._raf=requestAnimationFrame(loop);};',
      'Renderer3D.prototype.stop=function(){if(this._raf)cancelAnimationFrame(this._raf);};',
      'Renderer3D.prototype.getMetrics=function(){var lo=0,rad=0,ents=(this.state&&this.state.entities)||{};if(this.proj){(this.proj.rooms||[]).forEach(function(r){var lId=(r.entities&&r.entities.light)||("light."+r.id);if(ents[lId]&&ents[lId].state==="on")lo++;});(this.proj.devices||[]).forEach(function(d){if(d.kind==="radar"&&d.entity&&ents[d.entity]&&ents[d.entity].state==="on")rad++;});}return{lightsOn:lo,activeRadars:rad};};',
      'Renderer3D.prototype.renderOnce=function(){if(!this.proj||!this.w)return;var ctx=this.ctx,w=this.w,h=this.h,bp=this.theme==="blueprint",ents=(this.state&&this.state.entities)||{};ctx.fillStyle=bp?"#edf4fc":"#090e17";ctx.fillRect(0,0,w,h);var cy=Math.cos(this.yaw),sy=Math.sin(this.yaw),sp=Math.sin(this.pitch),cp=Math.cos(this.pitch),z=this.zoom;var proj=function(x,y,zz){var rx=(x-5)*cy-(y-4)*sy,ry=(x-5)*sy+(y-4)*cy;return [w*0.5+rx*z,h*0.54+ry*sp*z-zz*cp*z];};(this.proj.rooms||[]).forEach(function(r){var fz=Number(r.floor_z)||0;if(this.floorFilter==="ground"&&fz>=1.5)return;if(this.floorFilter==="upper"&&fz<1.5)return;var p=r.poly||[];if(p.length<3)return;var wh=Number(r.wall_h)||2.7;var lId=(r.entities&&r.entities.light)||("light."+r.id);var on=ents[lId]&&ents[lId].state==="on";ctx.beginPath();p.forEach(function(pt,i){var s=proj(pt[0],pt[1],fz);if(i===0)ctx.moveTo(s[0],s[1]);else ctx.lineTo(s[0],s[1]);});ctx.closePath();ctx.fillStyle=on?"rgba(245,158,11,0.34)":(bp?"rgba(2,132,199,0.16)":"rgba(56,189,248,0.16)");ctx.fill();ctx.strokeStyle=bp?"#1e3a5f":"#64748b";ctx.lineWidth=1.5;ctx.stroke();ctx.beginPath();p.forEach(function(pt,i){var s=proj(pt[0],pt[1],fz+wh);if(i===0)ctx.moveTo(s[0],s[1]);else ctx.lineTo(s[0],s[1]);});ctx.closePath();ctx.strokeStyle=bp?"rgba(30,58,95,0.45)":"rgba(148,163,184,0.35)";ctx.stroke();},this);};',
      'F.Renderer3D=Renderer3D;',
      '})(window);'
    ].join('');
  }

  function buildStandaloneHtml(project, options) {
    options = options || {};
    var theme = options.theme === 'blueprint' ? 'blueprint' : 'dark';
    var xray = options.xray || 'architecture';
    var kiosk = !!options.kiosk;
    var lockCamera = !!options.lockCamera;
    var nightDim = !!options.nightDim;
    var nightStart = options.nightStart != null && isFinite(Number(options.nightStart)) ? Number(options.nightStart) : 22;
    var nightEnd = options.nightEnd != null && isFinite(Number(options.nightEnd)) ? Number(options.nightEnd) : 7;
    var title = (project && project.name) ? project.name : 'My 3D Smart Home Twin';
    var slug = String((project && (project.id || project.name)) || 'twin')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'twin';
    var hasFull = !!(cachedSources.renderer3d && cachedSources.ha_connector);
    var preludeScript = getStandalonePrelude();
    var engineScript = hasFull
      ? (safeJsForScript(cachedSources.renderer3d) + '\n' + safeJsForScript(cachedSources.ha_connector))
      : getCompactFallbackEngine();

    var projectJson = safeJsonForScript(project);
    var kioskConfigJson = safeJsonForScript({
      kiosk: kiosk,
      lockCamera: lockCamera,
      nightDim: nightDim,
      nightStart: nightStart,
      nightEnd: nightEnd
    });

    var roomsList = (project && project.rooms) || [];
    var hasGround = roomsList.some(function (r) { return (Number(r.floor_z) || 0) < 1.5; });
    var hasUpper = roomsList.some(function (r) { return (Number(r.floor_z) || 0) >= 1.5; });
    var isMultiStory = hasGround && hasUpper;

    var floorButtonsHtml = isMultiStory
      ? '  <span class="sep"></span><button data-f="all" class="on">All</button><button data-f="ground">Ground</button><button data-f="upper">Upper</button>'
      : '';

    var fsBtnHtml = kiosk
      ? '    <button id="fsBtn" title="Toggle Fullscreen">Fullscreen</button>'
      : '';

    var orbBtnHtml = kiosk
      ? ''
      : '  <button id="orbBtn">Auto-Orbit</button>';

    var lockBtnHtml = (kiosk || lockCamera)
      ? '  <span class="sep"></span><button id="lockBtn"' + (lockCamera ? ' class="on"' : '') + '>' + (lockCamera ? 'Cam Locked' : 'Lock Cam') + '</button>'
      : '';

    var demoActionBtnsHtml = kiosk
      ? ''
      : [
          '  <span class="sep"></span>',
          '  <button id="doorBtn">Door</button>',
          '  <button id="musBtn">Music</button>',
          '  <button id="snapBtn">Snapshot PNG</button>'
        ].join('\n');

    var nightOverlayHtml = nightDim
      ? '<div id="nightVeil" class="night-veil" aria-hidden="true"></div>\n<div id="nightPill" class="night-pill">Night Mode · Tap to wake</div>'
      : '';

    var html = [
      '<!DOCTYPE html>',
      '<html lang="en" data-theme="' + escapeHtml(theme) + '"' + (kiosk ? ' data-kiosk="1"' : '') + '>',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>' + escapeHtml(title) + ' — Floorplan2Twin 3D Dashboard</title>',
      '<style>',
      ':root{--bg:#080c14;--glass:rgba(13,19,31,.86);--bdr:rgba(148,163,184,.18);--txt:#eef4ff;--mut:#94a3b8;--acc:#38bdf8;--amb:#f59e0b;--red:#f43f5e;--grn:#10b981;--vio:#a78bfa;}',
      '[data-theme="blueprint"]{--bg:#edf4fc;--glass:rgba(255,255,255,.9);--bdr:rgba(15,39,77,.16);--txt:#0d2142;--mut:#476087;--acc:#0284c7;}',
      '*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:var(--bg);color:var(--txt);font:13px/1.4 ui-sans-serif,system-ui,-apple-system,sans-serif}',
      '#cv{display:block;width:100vw;height:100vh}',
      '.hud{position:fixed;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;pointer-events:none;flex-wrap:wrap;z-index:10}',
      '.bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;background:var(--glass);backdrop-filter:blur(10px);border:1px solid var(--bdr);border-radius:12px;padding:6px 10px;pointer-events:auto}',
      '.title{font-weight:700;margin-right:4px}.m{font:600 11.5px ui-monospace,monospace;color:var(--mut)}.m b{color:var(--txt)}.m .rad{color:var(--amb)}',
      'button{cursor:pointer;border:1px solid var(--bdr);background:transparent;color:var(--mut);border-radius:999px;padding:4px 10px;font:500 11.5px inherit}',
      'button:hover{color:var(--txt);border-color:var(--acc)}button.on{background:rgba(56,189,248,.16);border-color:var(--acc);color:var(--acc);font-weight:600}',
      '.sep{width:1px;height:16px;background:var(--bdr);margin:0 2px}',
      '.dock{position:fixed;bottom:14px;left:50%;transform:translateX(-50%);max-width:calc(100vw - 24px);z-index:10}',
      '.ha-pop{position:fixed;top:62px;right:12px;width:290px;display:none;flex-direction:column;gap:8px;background:var(--glass);backdrop-filter:blur(12px);border:1px solid var(--bdr);border-radius:12px;padding:12px;z-index:20}',
      '.ha-pop.open{display:flex}.ha-pop input[type=text],.ha-pop input[type=password]{width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--bdr);background:var(--bg);color:var(--txt);font-size:12px}',
      '.dot{width:8px;height:8px;border-radius:50%;background:var(--amb);display:inline-block}.dot.live{background:var(--grn)}.dot.off{background:var(--red)}',
      '.night-veil{position:fixed;inset:0;background:rgba(2,6,14,.58);pointer-events:none;opacity:0;transition:opacity .45s ease;z-index:15}',
      '.night-veil.active{opacity:1}',
      '.night-pill{position:fixed;bottom:14px;right:14px;display:none;align-items:center;gap:6px;background:var(--glass);border:1px solid var(--bdr);border-radius:999px;padding:4px 10px;font:600 11px ui-monospace,monospace;color:var(--mut);z-index:16;pointer-events:none}',
      '.night-pill.show{display:inline-flex}',
      '</style>',
      '</head>',
      '<body>',
      '<canvas id="cv"></canvas>',
      '<div class="hud">',
      '  <div class="bar">',
      '    <span class="dot" id="sdot"></span><span class="m" id="modeTxt">Demo</span>',
      '    <span class="title">' + escapeHtml(title) + '</span>',
      '    <span class="m" id="stats"></span>',
      '  </div>',
      '  <div class="bar" id="xrays">',
      '    <button data-x="architecture">Architecture</button>',
      '    <button data-x="thermal">Thermal</button>',
      '    <button data-x="acoustic">Acoustic</button>',
      '    <button data-x="fleet">Fleet</button>',
      '    <button id="thmBtn">Theme</button>',
      '    <button id="haBtn">HA Live</button>',
      fsBtnHtml,
      '  </div>',
      '</div>',
      '<div class="bar dock">',
      '  <button data-c="iso" class="on">Iso</button>',
      '  <button data-c="top">Top</button>',
      '  <button data-c="cutaway">Cutaway</button>',
      orbBtnHtml,
      floorButtonsHtml,
      lockBtnHtml,
      demoActionBtnsHtml,
      '</div>',
      nightOverlayHtml,
      '<div class="ha-pop" id="haPop">',
      '  <div style="font-weight:700;display:flex;justify-content:space-between"><span>Home Assistant WebSocket</span><button id="haClose" style="padding:1px 7px">x</button></div>',
      '  <div class="m" id="haStat">Mode: Interactive Demo</div>',
      '  <input id="haUrl" type="text" placeholder="ws://homeassistant.local:8123">',
      '  <input id="haTok" type="password" placeholder="Long-Lived Access Token (localStorage only)">',
      '  <label style="font-size:11.5px;display:flex;gap:6px;align-items:center"><input id="haCtrl" type="checkbox"> Allow control (read-only by default)</label>',
      '  <div style="display:flex;gap:6px"><button id="haConn" class="on" style="flex:1">Connect</button><button id="haDemo" style="flex:1">Demo</button><button id="haForget" style="flex:1">Forget token</button></div>',
      '</div>',
      '<script>',
      preludeScript,
      engineScript,
      '</script>',
      '<script>',
      '(function(){',
      'var PROJECT=' + projectJson + ';',
      'var KIOSK_CFG=' + kioskConfigJson + ';',
      'var SLUG="' + escapeHtml(slug) + '";',
      'var qs=new URLSearchParams(location.search);',
      'var theme=qs.get("theme")||document.documentElement.dataset.theme||"dark";',
      'var userPreferredTheme=theme;',
      'var xray=qs.get("xray")||"' + escapeHtml(xray) + '";',
      'var autoOrb=false;',
      'var camLocked=!!KIOSK_CFG.lockCamera||qs.get("lock")==="1";',
      'document.documentElement.dataset.theme=theme;',
      'var cv=document.getElementById("cv");',
      'var r3d=new F2T.Renderer3D(cv,{theme:theme});',
      'var ha=new F2T.HAConnector({onStateChange:function(s){r3d.setState(s);updateHud(s);},onStatus:function(st){if(st&&st.connected&&st.mode==="ha"){try{localStorage.setItem("f2t_ha_auto","1");}catch(e){}}syncMode();var msg=typeof st==="string"?st:(st.message||st.mode||"Demo");document.getElementById("haStat").textContent="Status: "+msg;}});',
      'var initialState=F2T.createDemoState(PROJECT);',
      'r3d.setProject(PROJECT);r3d.setTheme(theme);r3d.setXRay(xray);r3d.setState(initialState);',
      'ha.setProject(PROJECT);if(!ha.getState()||!Object.keys((ha.getState().entities)||{}) .length){ha.state=initialState;}',
      'r3d.setState(ha.getState());',
      'r3d.onRoomClick(function(rm){var id=typeof rm==="string"?rm:(rm&&rm.id);if(id)ha.toggleRoomLight(PROJECT,id);});',
      'if(typeof r3d.onPersonDrag==="function"){r3d.onPersonDrag(function(x,y){if(typeof ha.setPersonPosition==="function")ha.setPersonPosition(PROJECT,x,y);});}',
      'function syncMode(){var s=ha&&ha.getState?ha.getState():null,live=!!s&&s.mode==="ha";document.getElementById("sdot").className="dot"+(live?(s.connected?" live":" off"):"");document.getElementById("modeTxt").textContent=live?(s.connected?"Live":"Offline"):"Demo";}',
      'function updateHud(s){syncMode();var area=0;(PROJECT.rooms||[]).forEach(function(r){area+=F2T.computeArea(r.poly);});var m=r3d.getMetrics?r3d.getMetrics():{};var lo=typeof m.lightsOn==="number"?m.lightsOn:0;var rad=typeof m.activeRadars==="number"?m.activeRadars:0;document.getElementById("stats").innerHTML="<b>"+(PROJECT.rooms||[]).length+"</b> rooms \\u2022 <b>"+area.toFixed(0)+"</b> m\\u00b2 \\u2022 <b>"+lo+"</b> lights"+(rad>0?" \\u2022 <b class=\\"rad\\">"+rad+" active radar</b>":"");}',
      'function syncX(){document.querySelectorAll("[data-x]").forEach(function(b){b.classList.toggle("on",b.dataset.x===xray);});}',
      'syncX();',
      'document.querySelectorAll("[data-x]").forEach(function(b){b.onclick=function(){xray=b.dataset.x;r3d.setXRay(xray);syncX();};});',
      'document.querySelectorAll("[data-c]").forEach(function(b){b.onclick=function(){document.querySelectorAll("[data-c]").forEach(function(x){x.classList.remove("on");});b.classList.add("on");r3d.setCameraPreset(b.dataset.c);};});',
      'document.querySelectorAll("[data-f]").forEach(function(b){b.onclick=function(){document.querySelectorAll("[data-f]").forEach(function(x){x.classList.remove("on");});b.classList.add("on");if(typeof r3d.setFloorFilter==="function")r3d.setFloorFilter(b.dataset.f);};});',
      'var orbBtn=document.getElementById("orbBtn");',
      'if(orbBtn){orbBtn.onclick=function(){if(camLocked)return;autoOrb=!autoOrb;this.classList.toggle("on",autoOrb);r3d.setAutoOrbit(autoOrb);};}',
      'function syncLockBtn(){var lb=document.getElementById("lockBtn");if(lb){lb.classList.toggle("on",camLocked);lb.textContent=camLocked?"Cam Locked":"Lock Cam";}if(camLocked&&autoOrb){autoOrb=false;if(orbBtn)orbBtn.classList.remove("on");r3d.setAutoOrbit(false);}}',
      'function setCameraLocked(v){camLocked=!!v;syncLockBtn();}',
      'var lockBtn=document.getElementById("lockBtn");',
      'if(lockBtn){lockBtn.onclick=function(){setCameraLocked(!camLocked);};syncLockBtn();}',
      'window.addEventListener("mousemove",function(e){if(camLocked&&r3d._dragging&&r3d._dragMode!=="person"){e.stopImmediatePropagation();}},true);',
      'cv.addEventListener("wheel",function(e){if(camLocked){e.preventDefault();e.stopImmediatePropagation();}},{capture:true,passive:false});',
      'cv.addEventListener("touchmove",function(e){if(camLocked){e.preventDefault();e.stopImmediatePropagation();}},{capture:true,passive:false});',
      'var fsBtn=document.getElementById("fsBtn");',
      'if(fsBtn){fsBtn.onclick=function(){try{if(!document.fullscreenElement){var req=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;if(req)req.call(document.documentElement);}else{var ex=document.exitFullscreen||document.webkitExitFullscreen;if(ex)ex.call(document);}}catch(e){}};document.addEventListener("fullscreenchange",function(){fsBtn.classList.toggle("on",!!document.fullscreenElement);fsBtn.textContent=document.fullscreenElement?"Exit Full":"Fullscreen";});}',
      'document.getElementById("thmBtn").onclick=function(){theme=theme==="dark"?"blueprint":"dark";userPreferredTheme=theme;document.documentElement.dataset.theme=theme;r3d.setTheme(theme);};',
      'var doorBtn=document.getElementById("doorBtn");if(doorBtn){doorBtn.onclick=function(){ha.toggleDoor(PROJECT);};}',
      'var musBtn=document.getElementById("musBtn");if(musBtn){musBtn.onclick=function(){ha.toggleMusic(PROJECT);};}',
      'var snapBtn=document.getElementById("snapBtn");if(snapBtn){snapBtn.onclick=function(){var url=typeof r3d.captureSnapshotDataURL==="function"?r3d.captureSnapshotDataURL(2):cv.toDataURL("image/png");var a=document.createElement("a");a.href=url;a.download="floorplan2twin-"+SLUG+".png";document.body.appendChild(a);a.click();document.body.removeChild(a);};}',
      'var nightEnabled=!!KIOSK_CFG.nightDim||qs.get("night")==="1";',
      'var nightVeil=document.getElementById("nightVeil"),nightPill=document.getElementById("nightPill");',
      'if(nightEnabled&&!nightVeil){nightVeil=document.createElement("div");nightVeil.id="nightVeil";nightVeil.className="night-veil";document.body.appendChild(nightVeil);nightPill=document.createElement("div");nightPill.id="nightPill";nightPill.className="night-pill";nightPill.textContent="Night Mode \\u00b7 Tap to wake";document.body.appendChild(nightPill);}',
      'var nightDimmed=false,nightWakeUntil=0,nightWakeTimer=null;',
      'function isNightHour(h,s,e){if(s===e)return false;return s>e?(h>=s||h<e):(h>=s&&h<e);}',
      'function checkNightDim(overrideHour,ignoreWake){if(!nightEnabled)return false;var h=(overrideHour!=null&&isFinite(Number(overrideHour)))?Number(overrideHour):new Date().getHours();var inNight=isNightHour(h,KIOSK_CFG.nightStart,KIOSK_CFG.nightEnd);if(ignoreWake)nightWakeUntil=0;var awake=!ignoreWake&&Date.now()<nightWakeUntil;nightDimmed=inNight&&!awake;if(nightVeil)nightVeil.classList.toggle("active",nightDimmed);if(nightPill)nightPill.classList.toggle("show",nightDimmed);if(inNight){if(theme!=="dark"){theme="dark";document.documentElement.dataset.theme="dark";r3d.setTheme("dark");}}else if(theme!==userPreferredTheme){theme=userPreferredTheme;document.documentElement.dataset.theme=theme;r3d.setTheme(theme);}return nightDimmed;}',
      'function wakeNightDim(ms){if(!nightEnabled)return;var dur=Number(ms)>0?Number(ms):30000;nightWakeUntil=Date.now()+dur;if(nightDimmed){nightDimmed=false;if(nightVeil)nightVeil.classList.remove("active");if(nightPill)nightPill.classList.remove("show");}clearTimeout(nightWakeTimer);nightWakeTimer=setTimeout(function(){checkNightDim();},dur+50);}',
      'var swallowUntil=0;function swallow(e){if(Date.now()<swallowUntil){e.stopImmediatePropagation();if(e.cancelable&&e.type!=="touchstart")e.preventDefault();}}',
      'if(nightEnabled){window.addEventListener("pointerdown",function(){if(nightDimmed)swallowUntil=Infinity;},true);["pointerup","pointercancel"].forEach(function(ev){window.addEventListener(ev,function(){if(swallowUntil===Infinity)swallowUntil=Date.now()+400;},true);});["mousedown","mouseup","click","touchstart","touchend"].forEach(function(ev){window.addEventListener(ev,swallow,{capture:true,passive:false});});}',
      'if(nightEnabled){checkNightDim();setInterval(function(){checkNightDim();},60000);["pointerdown","touchstart","keydown"].forEach(function(ev){document.addEventListener(ev,function(){if(nightDimmed||Date.now()<nightWakeUntil)wakeNightDim(30000);},{passive:true});});}',
      'var pop=document.getElementById("haPop");',
      'document.getElementById("haBtn").onclick=function(){pop.classList.toggle("open");};',
      'document.getElementById("haClose").onclick=function(){pop.classList.remove("open");};',
      'function defaultHaUrl(){return /^https?:$/.test(location.protocol)&&location.pathname.indexOf("/local/")===0?location.origin:"ws://homeassistant.local:8123";}',
      'var uIn=document.getElementById("haUrl"),tIn=document.getElementById("haTok"),cIn=document.getElementById("haCtrl");',
      'try{uIn.value=qs.get("ha_url")||localStorage.getItem("f2t_ha_url")||defaultHaUrl();tIn.value=localStorage.getItem("f2t_ha_token")||"";cIn.checked=!!(ha.getSavedConfig&&(ha.getSavedConfig()||{}).allowControl);}catch(e){uIn.value=uIn.value||defaultHaUrl();}',
      'document.getElementById("haConn").onclick=function(){try{localStorage.setItem("f2t_ha_url",uIn.value);localStorage.setItem("f2t_ha_token",tIn.value);}catch(e){}ha.connectHA(uIn.value.trim(),tIn.value.trim(),cIn.checked);};',
      'document.getElementById("haDemo").onclick=function(){try{localStorage.removeItem("f2t_ha_auto");}catch(e){}ha.disconnectHA();};',
      'document.getElementById("haForget").onclick=function(){tIn.value="";try{localStorage.removeItem("f2t_ha_auto");localStorage.removeItem("f2t_ha_token");}catch(e){}if(ha.clearSavedConfig)ha.clearSavedConfig();ha.disconnectHA();};',
      'window.__F2T_DASHBOARD__={renderer:r3d,ha:ha,project:PROJECT,kioskConfig:KIOSK_CFG,getMetrics:function(){return r3d.getMetrics?r3d.getMetrics():{};},setCameraLocked:setCameraLocked,isCameraLocked:function(){return camLocked;},checkNightDim:checkNightDim,wakeNightDim:wakeNightDim,isNightDimmed:function(){return nightDimmed;}};',
      'window.addEventListener("resize",function(){r3d.resize();});',
      'r3d.resize();r3d.start();updateHud(ha.getState());',
      'try{if(localStorage.getItem("f2t_ha_auto")==="1"&&tIn.value&&!qs.has("demo"))ha.connectHA(uIn.value.trim(),tIn.value.trim(),cIn.checked,true);}catch(e){}',
      '})();',
      '</script>',
      '</body>',
      '</html>'
    ].filter(function (line) { return line !== ''; }).join('\n');

    var bytes = new Blob([html]).size;
    return {
      html: html,
      bytes: bytes,
      kb: (bytes / 1024).toFixed(1),
      usedFullEngine: hasFull,
      kiosk: kiosk,
      lockCamera: lockCamera,
      nightDim: nightDim
    };
  }

  function buildLovelaceYaml(filename, project) {
    var cleanName = String(filename || 'my-twin.html').replace(/[^a-zA-Z0-9._-]/g, '');
    if (!cleanName.endsWith('.html')) cleanName += '.html';
    var title = String((project && project.name) || '3D Smart Home Twin').replace(/\s+/g, ' ').trim();

    var cardYaml = [
      'type: iframe',
      'title: ' + JSON.stringify(title), // quoted, because a name may contain ':' or '#'
      'url: /local/' + cleanName,
      'aspect_ratio: 62%',
      'grid_options:',
      '  columns: full',
      '  rows: 8',
      '# Drop ' + cleanName + ' into /config/www/' + cleanName
    ].join('\n');

    var panelYaml = [
      '# Settings > Dashboards > Add dashboard > New dashboard from scratch.',
      '# Open it, then Edit > three dots > Raw configuration editor, and paste:',
      'views:',
      '  - title: 3D Home Twin',
      '    icon: mdi:home-floor-3',
      '    type: panel',
      '    cards:',
      '      - type: iframe',
      '        url: /local/' + cleanName
    ].join('\n');

    return {
      filename: cleanName,
      cardYaml: cardYaml,
      panelYaml: panelYaml
    };
  }

  function exportProjectJson(project) {
    return JSON.stringify({
      format: 'floorplan2twin',
      version: 1,
      exportedAt: new Date().toISOString(),
      project: project
    }, null, 2);
  }

  function parseProjectJson(text) {
    var parsed = JSON.parse(text);
    var proj = (parsed && parsed.project && Array.isArray(parsed.project.rooms))
      ? parsed.project
      : parsed;
    if (!proj || !Array.isArray(proj.rooms)) {
      throw new Error('Invalid Floorplan2Twin blueprint: missing rooms[] array.');
    }
    // A blueprint may come from a stranger: keep only the types the studio expects.
    // Colours end up in CSS, so anything but a hex value could load an outside URL.
    function str(v, dflt) { return (typeof v === 'string' || typeof v === 'number') && String(v) ? String(v) : dflt; }
    function num(v, dflt) { return v != null && v !== '' && isFinite(Number(v)) ? Number(v) : dflt; }
    function color(v, dflt) { return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? v : dflt; }
    function objects(arr) {
      return (Array.isArray(arr) ? arr : []).filter(function (o) { return o && typeof o === 'object' && !Array.isArray(o); });
    }
    function isPoint(pt) { return Array.isArray(pt) && num(pt[0], null) != null && num(pt[1], null) != null; }

    var rooms = objects(proj.rooms).filter(function (r) {
      r.poly = (Array.isArray(r.poly) ? r.poly : []).filter(isPoint).map(function (pt) { return [Number(pt[0]), Number(pt[1])]; });
      return r.poly.length >= 3;
    });
    if (proj.rooms.length && !rooms.length) {
      throw new Error('No room in this blueprint has a usable outline (poly needs 3 or more [x, y] points).');
    }
    proj.id = str(proj.id, 'imported_' + Date.now());
    proj.name = str(proj.name, 'Imported Home');
    proj.subtitle = str(proj.subtitle, 'Imported Blueprint');
    proj.rooms = rooms;
    proj.rooms.forEach(function (r, idx) {
      var ents = r.entities || {};
      r.id = str(r.id, 'room_' + (idx + 1));
      r.name = str(r.name, 'Room ' + (idx + 1));
      r.kind = str(r.kind, 'living');
      r.floor_z = num(r.floor_z, 0);
      r.wall_h = num(r.wall_h, 2.7) || 2.7;
      r.color = color(r.color, '#38bdf8');
      r.entities = { light: str(ents.light, ''), climate: str(ents.climate, ''), temp: str(ents.temp, '') };
    });
    proj.devices = objects(proj.devices);
    proj.devices.forEach(function (d, idx) {
      d.id = str(d.id, 'device_' + (idx + 1));
      d.kind = str(d.kind, 'sensor');
      d.label = str(d.label, d.kind);
      d.entity = str(d.entity, '');
      d.room = str(d.room, '');
      d.x = num(d.x, 0);
      d.y = num(d.y, 0);
      d.z = num(d.z, 1.5);
      ['yaw_deg', 'range_m', 'fov_deg'].forEach(function (k) { if (k in d) d[k] = num(d[k], 0); });
    });
    proj.props = objects(proj.props);
    proj.props.forEach(function (p, idx) {
      p.id = str(p.id, 'prop_' + (idx + 1));
      p.kind = str(p.kind, 'furniture');
      p.label = str(p.label, '');
      p.x = num(p.x, 0);
      p.y = num(p.y, 0);
      p.z = num(p.z, 0);
      p.w = num(p.w, 1);
      p.d = num(p.d, 0.8);
      p.h = num(p.h, 0.8);
      p.color = color(p.color, '#475569');
    });
    proj.acoustics = objects(proj.acoustics);
    return proj;
  }

  function downloadText(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  F2T.Exporter = {
    preloadSources: preloadSources,
    buildStandaloneHtml: buildStandaloneHtml,
    buildLovelaceYaml: buildLovelaceYaml,
    exportProjectJson: exportProjectJson,
    parseProjectJson: parseProjectJson,
    downloadText: downloadText
  };
})(window);
