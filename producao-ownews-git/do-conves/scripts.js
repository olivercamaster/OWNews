/* Do Convés — script inline do artigo (movido do worker.js em 22/12/2026 para liberar espaço no limite de tamanho).
 * Rolagem 25/50/75/90/100 (dc_leitura_*), clique em outro editorial (dc_outro_editorial_<chave>) e nos
 * botões de compartilhar globais (dc_compartilhar_<canal>). Tempo ativo/conclusão: public/js/do-conves-metricas.js. */
export const DC_ART_SCRIPT = '<script>(function(){function ev(n){if(window.ownewsEvento)window.ownewsEvento(n);}' +
  'var c=document.querySelector(".dc-corpo");if(c){var marcos=[25,50,75,90,100],feitos={},t=null;' +
  'var medir=function(){var r=c.getBoundingClientRect();if(r.height<=0)return;var pct=Math.min(r.height,Math.max(0,window.innerHeight-r.top))/r.height*100;' +
  'for(var i=0;i<marcos.length;i++){var m=marcos[i];if(pct>=m-0.5&&!feitos[m]){feitos[m]=1;ev("dc_leitura_"+m);}}if(feitos[100])window.removeEventListener("scroll",agendar);};' +
  'var agendar=function(){if(t)return;t=setTimeout(function(){t=null;medir();},250);};window.addEventListener("scroll",agendar,{passive:true});' +
  'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",medir);else medir();}' +
  'document.addEventListener("click",function(e){var a=e.target.closest?e.target.closest("a[data-dc],[id^=share]"):null;if(!a)return;' +
  'if(a.hasAttribute("data-dc"))ev("dc_outro_editorial_"+a.getAttribute("data-dc"));else ev("dc_compartilhar_"+a.id.slice(5).toLowerCase());});})();</script>';
