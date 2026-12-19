"use strict";

function showSiteSection() {
  const isCard = location.hash === "#card";
  $("editor-view").hidden = isCard;
  $("editor-toolbar").hidden = isCard;
  $("drop-cover").hidden = true;
  $("card-view").hidden = !isCard;
  $(isCard ? "editor-link" : "card-link").removeAttribute("aria-current");
  $(isCard ? "card-link" : "editor-link").setAttribute("aria-current", "page");
  document.title = isCard ? "Софи — графический дизайнер" : "ACID — фоторедактор";
}

window.addEventListener("hashchange", showSiteSection);
showSiteSection();

const worksTrack = document.querySelector(".works-track");
const repeatedWorks = worksTrack.firstElementChild.cloneNode(true);
repeatedWorks.setAttribute("aria-hidden", "true");
worksTrack.append(repeatedWorks);
worksTrack.classList.add("is-looping");
