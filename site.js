(function(){
var menu=document.getElementById("menu"),burger=document.getElementById("burger"),dd=document.querySelector(".dd"),ddb=dd.firstElementChild;
burger.onclick=function(){var o=menu.classList.toggle("open");burger.setAttribute("aria-expanded",o)};
ddb.onclick=function(e){e.stopPropagation();var o=dd.classList.toggle("open");this.setAttribute("aria-expanded",o)};
document.addEventListener("click",function(e){if(!dd.contains(e.target)){dd.classList.remove("open");ddb.setAttribute("aria-expanded","false")}});
document.addEventListener("keydown",function(e){if(e.key==="Escape"){dd.classList.remove("open");ddb.setAttribute("aria-expanded","false");if(menu.classList.contains("open")){menu.classList.remove("open");burger.setAttribute("aria-expanded","false");burger.focus()}}});menu.addEventListener("click",function(e){if(e.target.closest("a")){menu.classList.remove("open");burger.setAttribute("aria-expanded","false")}});
var hd=document.querySelector("header");function top(){hd.classList.toggle("is-top",window.scrollY<=8)}top();addEventListener("scroll",top,{passive:true});
document.documentElement.classList.add("js");
var mq=document.querySelector(".mq ul");if(mq){var cl=mq.cloneNode(true);cl.setAttribute("aria-hidden","true");mq.parentNode.appendChild(cl)}
if(!CSS.supports("(animation-timeline: view()) and (animation-range: entry)")){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}})},{threshold:.15});document.querySelectorAll(".rv").forEach(function(el,i){el.style.transitionDelay=(i%4)*70+"ms";io.observe(el)})}


  /* Écran de chargement : retiré à la fin du chargement (affichage minimal pour éviter un clignotement) */
  var root=document.documentElement,t0=performance.now();
  function done(){
    if(root.classList.contains("loaded"))return;
    root.classList.add("loaded");
    setTimeout(function(){root.classList.remove("loading")},600);
  }
  function ready(){setTimeout(done,Math.max(0,700-(performance.now()-t0)))}
  if(document.readyState==="complete")ready();else addEventListener("load",ready);
  setTimeout(done,5000);
})();
