(function(){
const URL="https://icjnyczcggtovesogxsj.supabase.co",KEY="sb_publishable_ej_chSpln0elhTrsEZjF8Q_ysK-iirx",TABLE="site_config",BUCKET="site-assets";
const $=s=>document.querySelector(s),form=$("#editor"),status=$("#status"),connection=$("#connection"),defaults={name:"Igor Auto Elétrica",phone:"5584981303652",insta:"igor_auto.eletrica",phoneDisplay:"",address:"Av. João Paulo II, 49E - Nova Esperança, Parnamirim - RN, 59144-850",footer:"Igor Auto Elétrica. Atendimento em elétrica automotiva em Nova Esperança, Parnamirim - RN.",heroTitle:"ENERGIA E PRECISÃO PARA SEGUIR EM FRENTE.",heroText:"Especialistas em elétrica automotiva, com atenção técnica e atendimento próximo para manter seu veículo em funcionamento.",btn:"Falar pelo WhatsApp",btnLink:"",hours:"",theme:"midnight",services:[{name:"Elétrica automotiva",description:"Soluções e reparos em sistemas elétricos do veículo.",active:true},{name:"Alternadores",description:"Verificação e manutenção do sistema de carga.",active:true},{name:"Motores de partida",description:"Diagnóstico e manutenção do sistema de partida.",active:true},{name:"Faróis e iluminação",description:"Cuidados com faróis e iluminação automotiva.",active:true}],gallery:[],mascot:{enabled:true,outfit:"standard",expression:"happy",animation:"idle"},reviews:{url:"",rating:"",count:""},customTheme:{primary:"#163b63",secondary:"#245a91",background:"#080b10",surface:"#111a27",text:"#f2f4f7",muted:"#a7b0bd",accent:"#d6a928",radius:18,font:"Manrope"}},themes={midnight:defaults.customTheme,ocean:{primary:"#145a78",secondary:"#247da0",background:"#071721",surface:"#102b39",text:"#eef8fb",muted:"#a9c4ce",accent:"#70c6d8",radius:18,font:"Manrope"},light:{primary:"#244f79",secondary:"#3979ad",background:"#f3f6fa",surface:"#ffffff",text:"#182536",muted:"#627184",accent:"#c18d19",radius:14,font:"Manrope"},performance:{primary:"#163b63",secondary:"#286db0",background:"#070a0f",surface:"#121a25",text:"#f4f6f8",muted:"#9ba8b8",accent:"#e0b331",radius:10,font:"Sora"}};
let client=null,cfg=Object.assign({},defaults),session=null;
function msg(t,bad){status.textContent=t;status.style.color=bad?"#ff9d9d":"#e7c65e"}
function setForm(){
const f=form.elements;
["name","phone","insta","phoneDisplay","address","footer","heroTitle","heroText","btn","btnLink","hours","theme"].forEach(k=>{if(f[k])f[k].value=cfg[k]||""});
const currentServices=Array.isArray(cfg.services)?cfg.services:String(cfg.services||"").split("\n").filter(Boolean).map(line=>{const p=line.split("|");return{name:p.shift().trim(),description:p.join("|").trim()}});f.services.value=currentServices.map(x=>x.name+" | "+x.description).join("\n");
f.reviewUrl.value=cfg.reviews?.url||"";f.rating.value=cfg.reviews?.rating||"";f.reviewCount.value=cfg.reviews?.count||"";
f.galleryUrls.value=(cfg.gallery||[]).map(x=>x.url).join("\n");
f.mascotEnabled.checked=cfg.mascot?.enabled!==false;f.outfit.value=cfg.mascot?.outfit||"standard";f.expression.value=cfg.mascot?.expression||"happy";f.animation.value=cfg.mascot?.animation||"idle";
const t=cfg.theme==="custom"?cfg.customTheme:(themes[cfg.theme]||themes.midnight);
["primary","secondary","background","surface","text","muted","accent","font","radius"].forEach(k=>{if(f[k])f[k].value=t[k]??""});
$("#logoInfo").textContent=cfg.logo?"Logo cadastrada.":"";$("#bannerInfo").textContent=cfg.banner?"Banner cadastrado.":"";$("#panoInfo").textContent=cfg.pano?"Imagem 360° cadastrada.":"";$("#galleryInfo").textContent=(cfg.gallery||[]).length+" imagem(ns) na galeria.";
}
async function boot(){
if(!window.supabase?.createClient){connection.textContent="Biblioteca Supabase indisponível.";return}
client=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true}});
const s=await client.auth.getSession();session=s.data.session;if(!session){location.replace("./login.html");return}
try{const r=await client.from(TABLE).select("config").eq("id","main").maybeSingle();if(r.error)throw r.error;if(r.data?.config)cfg=Object.assign({},defaults,r.data.config);if(["5584981535031","5584981606145"].includes(String(cfg.phone||"").replace(/\D/g,"")))cfg.phone=defaults.phone;connection.textContent="Conectado ao Supabase. A publicação será validada pelas políticas de administrador.";setForm()}catch(e){connection.textContent="Supabase não respondeu: "+e.message+". O banco precisa estar ativo e configurado; não é possível publicar enquanto isso." ;setForm()}
}
function collect(){
const f=form.elements,c=Object.assign({},cfg);
["name","phone","insta","phoneDisplay","address","footer","heroTitle","heroText","btn","btnLink","hours"].forEach(k=>c[k]=f[k].value.trim());
c.phone=c.phone.replace(/\D/g,"");
c.services=f.services.value.split("\n").map(line=>line.trim()).filter(Boolean).map(line=>{const p=line.split("|");return{name:p.shift().trim(),description:p.join("|").trim(),active:true}});
c.theme=f.theme.value;
c.customTheme={primary:f.primary.value,secondary:f.secondary.value,background:f.background.value,surface:f.surface.value,text:f.text.value,muted:f.muted.value,accent:f.accent.value,font:f.font.value,radius:Number(f.radius.value||18)};
c.mascot={enabled:f.mascotEnabled.checked,outfit:f.outfit.value,expression:f.expression.value,animation:f.animation.value};
c.reviews={url:f.reviewUrl.value.trim(),rating:f.rating.value.trim(),count:f.reviewCount.value.trim()};
c.gallery=f.galleryUrls.value.split("\n").map(x=>x.trim()).filter(x=>/^https:\/\//i.test(x)).map(url=>({url,alt:"Imagem da Igor Auto Elétrica"}));
return c;
}
async function upload(input,folder){
const file=input.files[0];if(!file)return null;
if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type))throw new Error("Formato não permitido para "+folder);
if(file.size>12*1024*1024)throw new Error("A imagem "+file.name+" excede 12 MB.");
const ext=file.name.split(".").pop().toLowerCase(),path=folder+"/"+Date.now()+"-"+crypto.randomUUID()+"."+ext;
const result=await client.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type,cacheControl:"3600"});if(result.error)throw result.error;
return client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
form.elements.theme.addEventListener("change",()=>{const t=themes[form.elements.theme.value];if(t)Object.keys(t).forEach(k=>{if(form.elements[k])form.elements[k].value=t[k]})});
$("#draft").addEventListener("click",()=>{try{localStorage.setItem("igor-site-draft",JSON.stringify(collect()));msg("Rascunho salvo somente neste navegador. Ainda não foi publicado.")}catch(e){msg("Não foi possível salvar o rascunho: "+e.message,true)}});
form.addEventListener("submit",async e=>{
e.preventDefault();if(!client||!session){msg("Sessão administrativa indisponível.",true);return}
const btn=$("#publish");btn.disabled=true;msg("Validando dados e enviando imagens…");
try{
const c=collect(),logo=await upload($("#logoFile"),"branding"),banner=await upload($("#bannerFile"),"banners"),pano=await upload($("#panoFile"),"360"),gallery=await upload($("#galleryFile"),"gallery");
if(logo)c.logo=logo;if(banner)c.banner=banner;if(pano)c.pano=pano;if(gallery)c.gallery.push({url:gallery,alt:"Imagem da oficina"});
const result=await client.from(TABLE).upsert({id:"main",config:c,updated_at:new Date().toISOString()},{onConflict:"id"});if(result.error)throw result.error;
cfg=c;localStorage.removeItem("igor-site-draft");msg("Publicado com sucesso. As alterações estão salvas no Supabase.");setForm();
}catch(err){msg("Falha ao publicar: "+(err.message||"erro desconhecido")+". Confirme se o projeto está ativo, se o SQL foi aplicado e se sua conta possui app_metadata.role = admin.",true)}
finally{btn.disabled=false}
});
$("#logout").addEventListener("click",async()=>{if(client)await client.auth.signOut();location.replace("./login.html")});
boot();
})();
