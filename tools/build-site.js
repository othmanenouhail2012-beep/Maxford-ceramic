/* Maxford Ceramic — génère le dossier site/ à partir de maxford-ceramic.html.
   - lit les données du fichier d'origine (catégories, collections, produits d'exemple) ;
   - dessine chaque illustration SVG en image JPEG avec Chromium (Playwright) ;
   - écrit une page HTML complète par page du site, sans JavaScript,
     prête pour l'import WordPress.com (wpcom-static-site-import).
   Les informations qu'on n'a pas encore (e-mail, téléphone, showrooms…) s'affichent « Non disponible ».
   Usage : node tools/build-site.js            (pages + images)
           node tools/build-site.js --no-img   (pages seules) */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "maxford-ceramic.html");
const OUT = path.join(ROOT, "site");
const IMGDIR = path.join(OUT, "assets/img");
const ND = "Non disponible";
const YEAR = 2026;
const NO_IMG = process.argv.includes("--no-img");

/* Données reprises de l'application d'origine (elles sont dans une fonction fermée, donc recopiées ici). */
const REPP = { douche:["paroi-linea","#262422"], baignoire:["baignoire-ovale","#F1EEE9"], meuble:["meuble-rive","#C59D6E"], robinetterie:["mitigeur-arc","#B9955A"], vasque:["vasque-cuvee","#F5F3EF"], wc:["wc-sora","#F5F3EF"], miroir:["miroir-lune","#B9955A"], carrelage:["zellige","#9DB3A8"] };
const SEL = ["meuble-rive","baignoire-ovale","mitigeur-arc","miroir-lune","vasque-cuvee","paroi-linea","faience-cannelee","plan-monolithe"];
const INSP = [
  { slug:"chaleureux", name:"Chaleureux", sub:"Terre cuite, blanc mat et laiton", col:"Galet", pal:["#C27554","#F1EEE9","#B9955A","#E9D9C8"],
    sc:{wall:"#E9D9C8",floorC:"#D9C7B5",light:true,arch:{x:130,y:60,w:340,c:"#C27554",op:.9},items:[{id:"miroir-lune",c:"#B9955A",x:190,y:96,s:220},{id:"baignoire-ovale",c:"#F1EEE9",x:30,y:90,s:540}]} },
  { slug:"mineral", name:"Minéral", sub:"Béton, ardoise et métal noir", col:"Atelier", pal:["#A7A39C","#3D3C3A","#262422","#CFCBC4"],
    sc:{wall:"#CFCBC4",floorC:"#BDB8B0",arch:{x:150,y:70,w:300,c:"#A7A39C",op:.6},items:[{id:"miroir-portique",c:"#262422",x:170,y:30,s:260},{id:"plan-monolithe",c:"#A7A39C",x:40,y:160,s:520}]} },
  { slug:"graphique", name:"Graphique", sub:"Blanc, noir mat et chrome", col:"Cannelé", pal:["#EEEAE3","#262422","#C7CBCF","#EEECE8"],
    sc:{wall:"#EEECE8",floorC:"#DCD8D1",arch:{x:170,y:70,w:260,c:"#262422",op:.92},items:[{id:"miroir-lune",c:"#C7CBCF",x:190,y:84,s:220},{id:"meuble-rive",c:"#EEEAE3",x:80,y:150,s:440}]} }
];
const COLB = [
  { col:"Cannelé", bg:"#DAD9CD", cta:"Trouvez votre meuble", img:"col-cannele",
    sc:{wall:"#DAD9CD",floorC:"#CBC4B5",light:true,arch:{x:150,y:40,w:300,c:"#8F9B85",op:.45},items:[{id:"miroir-portique",c:"#B9955A",x:180,y:40,s:240},{id:"meuble-rive",c:"#C59D6E",x:90,y:124,s:420}]} },
  { col:"Galet", bg:"#E9D8C9", cta:"Trouvez votre baignoire", img:"col-galet",
    sc:{wall:"#E9D8C9",floorC:"#D8C6B4",light:true,arch:{x:110,y:30,w:380,c:"#C27554",op:.85},items:[{id:"applique-globe",c:"#B9955A",x:360,y:40,s:200},{id:"baignoire-galet",c:"#F1EEE9",x:20,y:68,s:560}]} }
];
const AMB = { "Cannelé":["#DAD9CD","#8F9B85",.45], "Galet":["#E9D8C9","#C27554",.85], "Atelier":["#CFCBC4","#A7A39C",.6], "Essentiel":["#E7E3DC","#D3CBBE",.9] };
const ABOUT = [
  ["Une salle de bain complète, au même endroit","De la douche au carrelage, en passant par les meubles, les vasques, la robinetterie, les WC et les miroirs : vous composez toute votre salle de bain avec des pièces pensées pour aller ensemble. Les finitions se répondent d'un univers à l'autre, du laiton brossé au noir mat."],
  ["Pourquoi la vente directe ?","Acheter en direct, c'est s'adresser à ceux qui choisissent les produits, sans intermédiaire entre la marque et votre projet. Vous savez à qui poser vos questions, avant comme après votre commande."],
  ["Des showrooms pour choisir sereinement","Une teinte, une texture ou la hauteur d'une vasque se jugent mieux en vrai. Nos showrooms en France et en Belgique vous permettent de voir et de toucher les produits avant de vous décider."],
  ["Commander en ligne ou en showroom","Ajoutez vos produits au panier, choisissez la livraison ou le retrait en showroom, puis validez votre demande. Nous revenons vers vous pour confirmer la disponibilité, la livraison et le règlement."]
];
const IC = {
  arrow:`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>`,
  plus:`<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M7 2v10M2 7h10"/></svg>`,
  chev:`<svg class="chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>`,
  direct:`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 14h20M17 7l7 7-7 7"/><circle cx="5" cy="14" r="2"/></svg>`,
  store:`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 24V12a8 8 0 0 1 16 0v12"/><path d="M3 24h22"/><path d="M11 24v-6h6v6"/></svg>`,
  cart:`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 10h16l-1.4 13H7.4L6 10Z"/><path d="M10.5 10V8a3.5 3.5 0 0 1 7 0v2"/></svg>`,
  truck:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>`,
  pin:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>`,
  chat:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 5h16v11H8l-4 4V5Z"/></svg>`,
  arch:`<svg class="sr-arch" viewBox="0 0 56 72" aria-hidden="true"><path d="M4 72V28a24 24 0 0 1 48 0v44" fill="none" stroke="#C98466" stroke-width="2"/></svg>`
};

/* ---------- outils ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
const slug = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const fmt = n => new Intl.NumberFormat("fr-FR",{ style:"currency", currency:"EUR", minimumFractionDigits:Number.isInteger(n)?0:2, maximumFractionDigits:2 }).format(n).replace(/\u202f/g, "\u00a0");
const plural = (n,w) => `${n} ${w}${n>1?"s":""}`;
const nd = () => `<span class="nd">${ND}</span>`;

let D; // données lues dans le fichier d'origine
const cat = id => D.CATS.find(c => c.id === id);
const prod = id => D.PRODUCTS.find(p => p.id === id);
const colFile = name => `collection-${slug(name)}.html`;
const catFile = id => `categorie-${id}.html`;
const prodFile = id => `produit-${id}.html`;
const priceFor = (p,si) => p.sizes ? p.sizes[si||0][1] : p.price;
const oldFor = (p,si) => p.old ? Math.round(priceFor(p,si) * p.old / priceFor(p,0)) : null;

/* ---------- gabarit commun ---------- */
const NAV = [
  ["catalogue.html","Produits"],["index.html#collections","Collections"],["index.html#inspiration","Inspiration"],
  ["nouveautes.html","Nouveautés"],["fin-de-serie.html","Fin de série"],["showrooms.html","Showrooms"],["contact.html","Contact"]
];
function header(current) {
  const cur = href => href === current ? ' aria-current="page"' : "";
  const items = NAV.map(([href,label]) => {
    if (href === "catalogue.html") return `<li class="has-sub"><a href="${href}"${cur(href)}>${label} ${IC.chev}</a><ul class="sub">${D.CATS.map(c=>`<li><a href="${catFile(c.id)}"><img src="assets/img/u-${c.id}.jpg" alt="" width="40" height="40" loading="lazy">${esc(c.name)}</a></li>`).join("")}<li class="all"><a href="catalogue.html">Voir tous les produits</a></li></ul></li>`;
    return `<li><a href="${href}"${cur(href)}${href==="fin-de-serie.html"?' class="hot"':""}>${label}</a></li>`;
  }).join("");
  return `<a class="skip" href="#contenu">Aller au contenu</a>
<div class="demo" role="note">Version de démonstration : les produits, les prix et les caractéristiques sont donnés à titre d'exemple.</div>
<div class="promo"><p>${D.CONFIG.promo.map(t=>`<span class="pm">${esc(t)}</span>`).join("")}</p></div>
<header class="hdr"><div class="wrap">
  <div class="hdr-top">
    <a href="index.html" class="logo" aria-label="Maxford Ceramic, accueil"><b>MAXFORD</b><small>CERAMIC</small></a>
    <div class="actions"><a class="icon-btn" href="showrooms.html">${IC.pin}<span class="lbl">Showrooms</span></a><a class="icon-btn" href="contact.html">${IC.chat}<span class="lbl">Contact</span></a></div>
  </div>
  <nav class="nav" aria-label="Navigation principale"><ul>${items}</ul></nav>
</div></header>`;
}
function footer() {
  return `<footer class="ftr"><div class="wrap">
  <div class="nl"><h2>Nouveautés et fins de série, <span class="serif">en avant-première.</span></h2>
    <form action="#" aria-label="Inscription à la newsletter"><label class="sr" for="nl-email">Votre adresse e-mail</label><input id="nl-email" type="email" name="email" placeholder="Votre adresse e-mail" autocomplete="email" required><button class="btn" type="submit">S'abonner</button></form></div>
  <div class="f-cols">
    <div><a href="index.html" class="logo" aria-label="Maxford Ceramic, accueil"><b>MAXFORD</b><small>CERAMIC</small></a><p class="f-about">Salle de bain haut de gamme en vente directe, avec des showrooms en France et en Belgique.</p></div>
    <div><h3>Produits</h3><ul>${D.CATS.map(c=>`<li><a href="${catFile(c.id)}">${esc(c.name)}</a></li>`).join("")}</ul></div>
    <div><h3>Inspirez-vous</h3><ul><li><a href="index.html#collections">Collections</a></li><li><a href="index.html#inspiration">Inspiration</a></li><li><a href="nouveautes.html">Nouveautés</a></li><li><a href="fin-de-serie.html">Fin de série</a></li></ul></div>
    <div><h3>Maxford Ceramic</h3><ul><li><a href="a-propos.html">Qui sommes-nous</a></li><li><a href="showrooms.html">Nos showrooms</a></li><li><a href="contact.html">Prendre rendez-vous</a></li></ul></div>
    <div><h3>Nous contacter</h3><ul><li>E-mail : ${nd()}</li><li>Téléphone : ${nd()}</li><li>WhatsApp : ${nd()}</li><li><a href="contact.html">Formulaire de contact</a></li></ul></div>
  </div>
  <div class="f-bot"><span>© ${YEAR} Maxford Ceramic. Tous droits réservés.</span><nav class="f-legal" aria-label="Informations légales"><a href="livraison-retrait.html">Livraison et retrait</a><a href="cgv.html">Conditions générales de vente</a><a href="mentions-legales.html">Mentions légales</a><a href="confidentialite.html">Confidentialité</a></nav><span>Réseaux sociaux : ${nd()}</span></div>
</div></footer>`;
}
function layout({ title, desc, current, body }) {
  const t = title ? `${title} — Maxford Ceramic` : "Maxford Ceramic — Salle de bain haut de gamme en vente directe";
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#ffffff">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="Maxford Ceramic">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(desc)}">
<link rel="preload" href="assets/fonts/inter-tight-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
${header(current)}
<main id="contenu">
${body}
</main>
${footer()}
</body>
</html>
`;
}
const crumbs = items => `<nav class="crumbs" aria-label="Fil d'Ariane"><ol>${items.map(([label,href],i)=>`<li>${href&&i<items.length-1?`<a href="${href}">${esc(label)}</a>`:`<span${i===items.length-1?' aria-current="page"':""}>${esc(label)}</span>`}</li>`).join("")}</ol></nav>`;

/* ---------- carte produit ---------- */
function card(p) {
  const c = cat(p.cat);
  const badge = p.old ? `<span class="badge badge--promo">−${Math.round((1-p.price/p.old)*100)} %</span>` : p.badge ? `<span class="badge">${esc(p.badge)}</span>` : "";
  const unit = p.unit ? ` <small>/ ${esc(p.unit)}</small>` : "";
  return `<article class="card"><a class="card-media" href="${prodFile(p.id)}" style="--pbg:${c.tbg}" tabindex="-1" aria-hidden="true">${badge}<img src="assets/img/p-${p.id}.jpg" alt="" width="800" height="800" loading="lazy"></a>
<div class="card-sw" aria-hidden="true">${p.finishes.map(f=>`<i style="background:${f.c}" title="${esc(f.n)}"></i>`).join("")}<small>${plural(p.finishes.length,"finition")}</small></div>
<a class="card-name" href="${prodFile(p.id)}">${esc(p.name)}</a><div class="card-meta">${esc(c.name)} · ${esc(p.col)}</div>
<div class="card-price">${p.sizes?"<small>dès</small> ":""}${fmt(p.from)}${unit}${p.old?`<s><span class="sr">au lieu de </span>${fmt(oldFor(p,0))}</s>`:""}</div></article>`;
}
const grid = (list, cls="") => list.length ? `<div class="grid ${cls}">${list.map(card).join("")}</div>` : `<p class="empty">Aucun produit pour le moment.</p>`;
const catChips = current => `<div class="chips">${D.CATS.map(c=>`<a class="chip" href="${catFile(c.id)}"${current===c.id?' aria-current="page"':""}><img src="assets/img/u-${c.id}.jpg" alt="" width="24" height="24" loading="lazy">${esc(c.name)}</a>`).join("")}<a class="chip" href="nouveautes.html"${current==="new"?' aria-current="page"':""}>Nouveautés</a><a class="chip" href="fin-de-serie.html"${current==="promo"?' aria-current="page"':""}>Fin de série</a></div>`;

/* ---------- pages ---------- */
function pageHome() {
  const showroomCard = s => `<div class="sr-card">${IC.arch}<span class="flag">${esc(s.country)}</span><h3>Showroom ${esc(s.country)}</h3>
<dl><dt>Ville</dt><dd>${nd()}</dd><dt>Adresse</dt><dd>${nd()}</dd><dt>Horaires</dt><dd>${nd()}</dd><dt>Téléphone</dt><dd>${nd()}</dd></dl>
<div class="sr-act"><a href="contact.html">Prendre rendez-vous</a></div></div>`;
  const body = `<section class="hero" aria-labelledby="hero-t"><img class="hero-img" src="assets/img/hero.jpg" alt="" width="2000" height="1167" fetchpriority="high">
  <div class="wrap"><div class="hero-text"><div class="eyebrow">Maxford Ceramic · Salle de bain haut de gamme</div>
  <h1 id="hero-t">La salle de bain haut de gamme, <span class="serif">en direct.</span></h1>
  <p>Douches, baignoires, meubles, robinetterie et carrelage, vendus sans intermédiaire. Commandez en ligne ou venez voir la matière dans nos showrooms, en France et en Belgique.</p>
  <div class="ctas"><a class="btn" href="catalogue.html">Découvrir les produits ${IC.arrow}</a><a class="btn btn--ghost" href="showrooms.html">Nos showrooms</a></div></div></div></section>
<section class="trust" aria-label="Nos engagements"><div class="wrap"><ul><li>${IC.direct}Vente directe, sans intermédiaire</li><li>${IC.store}Showrooms en France et en Belgique</li><li>${IC.cart}Commande en ligne ou en showroom</li></ul></div></section>

<section class="sec" id="univers"><div class="wrap"><div class="sec-head"><div><div class="eyebrow">Nos univers</div><h2 class="h2">Découvrez nos <span class="serif">univers</span></h2></div><a class="link-u" href="catalogue.html">Voir tout le catalogue</a></div>
  <div class="univ">${D.CATS.map(c=>{const n=D.PRODUCTS.filter(p=>p.cat===c.id).length;return `<a class="utile" href="${catFile(c.id)}" style="--tbg:${c.tbg}"><span class="u-count">${plural(n,"produit")}</span><img class="u-art" src="assets/img/u-${c.id}.jpg" alt="" width="600" height="600" loading="lazy"><span class="u-name">${esc(c.name)}<span class="arrow-c">${IC.arrow}</span></span></a>`}).join("")}</div></div></section>

<section class="sec sec--flush" id="collections"><div class="wrap"><div class="sec-head"><div><div class="eyebrow">Collections</div><h2 class="h2">Trouvez votre <span class="serif">style</span></h2></div></div>
  <div class="cols2">${COLB.map(b=>`<a class="colb" href="${colFile(b.col)}" style="background:${b.bg}"><img class="colb-art" src="assets/img/${b.img}.jpg" alt="" width="900" height="960" loading="lazy"><div class="colb-card"><div class="eyebrow">Collection</div><h3>${esc(b.col)}</h3><p>${esc(D.COLLECTIONS[b.col].desc)}</p><span class="link-u">${b.cta}</span></div></a>`).join("")}</div></div></section>

<div class="marq" aria-hidden="true"><p>${D.CATS.concat(D.CATS).map(c=>`<span>${esc(c.name)}<i>✦</i></span>`).join("")}</p></div>

<section class="sec" id="selection"><div class="wrap"><div class="sec-head"><div><div class="eyebrow">Sélection</div><h2 class="h2">La sélection <span class="serif">du moment</span></h2></div><a class="link-u" href="catalogue.html">Tout voir</a></div>
  ${grid(SEL.map(prod),"grid--4")}</div></section>

<section class="sec sec--flush" id="inspiration"><div class="wrap"><div class="sec-head"><div><div class="eyebrow">Inspiration</div><h2 class="h2">Inspirez-<span class="serif">vous</span></h2></div><p class="lead" style="max-width:420px">Trois ambiances pour composer votre salle de bain, de la teinte des murs à la finition de la robinetterie.</p></div>
  <div class="insp">${INSP.map(i=>`<a class="icard" href="${colFile(i.col)}" style="background:${i.sc.wall}"><img class="i-art" src="assets/img/amb-${i.slug}.jpg" alt="" width="900" height="960" loading="lazy"><div class="i-txt"><div><h3>${i.name}</h3><div class="i-sub">${i.sub}</div><div class="pal" aria-hidden="true">${i.pal.map(c=>`<i style="background:${c}"></i>`).join("")}</div></div><span class="arrow-c">${IC.arrow}</span></div></a>`).join("")}</div></div></section>

<section class="sec dark" id="showrooms"><div class="wrap sr-grid"><div><div class="eyebrow">Showrooms</div><h2 class="h2">Venez toucher <span class="serif">la matière</span></h2><p class="lead" style="margin-top:18px">Voir les finitions en vrai, comparer les teintes, parler de votre projet : nos showrooms vous accueillent en France et en Belgique.</p>
  <div class="sr-cards">${D.CONFIG.showrooms.map(showroomCard).join("")}</div></div>
  <div class="rdv"><h3>Demande de rendez-vous</h3><p>Indiquez le showroom et vos disponibilités, nous revenons vers vous pour confirmer.</p><a class="btn btn--light btn--block" href="contact.html">Demander un rendez-vous</a></div></div></section>

<section class="sec" id="apropos"><div class="wrap about"><div class="about-h"><div class="eyebrow">À propos</div><h2 class="h2">Maxford Ceramic, la salle de bain haut de gamme <span class="serif">en vente directe</span></h2></div>
  <div class="about-b">${ABOUT.map(([h,p])=>`<h3>${h}</h3><p>${p}</p>`).join("")}</div></div></section>`;
  return layout({ title:"", desc:"Douches, baignoires, meubles, robinetterie, vasques, WC, miroirs et carrelage. Maxford Ceramic, la salle de bain haut de gamme en vente directe, avec des showrooms en France et en Belgique.", current:"index.html", body });
}

function listingPage({ file, title, desc, crumbItems, chipsFor, list, current }) {
  const body = `<div class="wrap cat-body">${crumbs(crumbItems)}
<div class="cat-head"><h1>${esc(title)}</h1>${desc?`<p>${esc(desc)}</p>`:""}</div>
${catChips(chipsFor)}
<div class="toolbar"><span class="count">${plural(list.length,"produit")}</span></div>
${grid(list)}</div>`;
  return [file, layout({ title, desc: desc || title, current, body })];
}

function pageCategory(c) {
  const list = D.PRODUCTS.filter(p=>p.cat===c.id);
  const subs = c.subs.map(s => ({ s, items: list.filter(p=>p.sub===s) })).filter(x=>x.items.length);
  const body = `<div class="wrap cat-body">${crumbs([["Accueil","index.html"],["Produits","catalogue.html"],[c.name]])}
<div class="cat-head"><h1>${esc(c.name)}</h1><p>${esc(c.desc)}</p></div>
<div class="chips"><a class="chip" href="catalogue.html">Tous les produits</a>${subs.map(x=>`<a class="chip" href="#${slug(x.s)}">${esc(x.s)}</a>`).join("")}</div>
${subs.map(x=>`<section class="subsec" id="${slug(x.s)}" aria-labelledby="h-${slug(x.s)}"><h2 id="h-${slug(x.s)}">${esc(x.s)} <small>${plural(x.items.length,"produit")}</small></h2>${grid(x.items)}</section>`).join("")}</div>`;
  return [catFile(c.id), layout({ title:c.name, desc:c.desc, current:"catalogue.html", body })];
}

function pageProduct(p) {
  const c = cat(p.cat), f0 = p.finishes[0];
  const unit = p.unit ? ` <small>/ ${esc(p.unit)}</small>` : "";
  const old = oldFor(p,0);
  const price = `${p.sizes?"<small>dès</small> ":""}${fmt(p.from)}${unit}${old?`<s><span class="sr">au lieu de </span>${fmt(old)}</s><span class="badge badge--promo">−${Math.round((1-p.from/old)*100)} %</span>`:""}`;
  let rel = D.PRODUCTS.filter(x=>x.id!==p.id&&x.col===p.col);
  rel = rel.concat(D.PRODUCTS.filter(x=>x.id!==p.id&&x.cat===p.cat&&!rel.includes(x))).concat(D.PRODUCTS.filter(x=>x.id!==p.id)).filter((x,i,a)=>a.indexOf(x)===i).slice(0,4);
  const body = `<div class="wrap">${crumbs([["Accueil","index.html"],[c.name,catFile(c.id)],[p.name]])}
<div class="pdp" style="--pbg:${c.tbg}">
  <div class="gal">
    <figure><img src="assets/img/p-${p.id}.jpg" alt="${esc(p.name)}, finition ${esc(f0.n)}" width="800" height="800" fetchpriority="high"></figure>
    <figure><img src="assets/img/s-${p.id}.jpg" alt="${esc(p.name)} en situation dans une salle de bain" width="800" height="800" loading="lazy"><figcaption>En situation</figcaption></figure>
  </div>
  <div class="pinfo">
    <div class="eyebrow"><a href="${colFile(p.col)}">Collection ${esc(p.col)}</a></div>
    <h1>${esc(p.name)}</h1><div class="ref">Réf. ${esc(p.ref)}</div>
    <div class="price-l">${price}</div><div class="ttc">Prix TTC${p.unit?" au "+esc(p.unit):""}</div>
    <h2 class="opt-label">Finitions disponibles</h2>
    <ul class="fin-list">${p.finishes.map(f=>`<li><i style="background:${f.c}" aria-hidden="true"></i>${esc(f.n)}</li>`).join("")}</ul>
    ${p.sizes?`<h2 class="opt-label">Dimensions et prix</h2><table class="size-t"><thead><tr><th scope="col">Dimension</th><th scope="col">Prix TTC</th></tr></thead><tbody>${p.sizes.map((s,i)=>`<tr><td>${esc(s[0])}</td><td>${oldFor(p,i)?`<s><span class="sr">au lieu de </span>${fmt(oldFor(p,i))}</s>`:""}${fmt(s[1])}</td></tr>`).join("")}</tbody></table>`:""}
    <div class="buy"><a class="btn btn--block" href="contact.html">Demander ce produit</a><a class="btn btn--ghost btn--block" href="showrooms.html">Voir ce produit en showroom</a></div>
    <ul class="reas"><li>${IC.direct}Vente directe, sans intermédiaire</li><li>${IC.truck}Livraison ou retrait en showroom, au choix</li><li>${IC.pin}Showrooms en France et en Belgique</li></ul>
    <div class="acc">
      <details open><summary>Description ${IC.plus}</summary><div class="acc-b"><p>${esc(p.desc)}</p></div></details>
      <details><summary>Caractéristiques ${IC.plus}</summary><div class="acc-b"><table class="specs"><tbody>${Object.entries(p.specs).map(([k,v])=>`<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}<tr><th scope="row">Finitions</th><td>${p.finishes.map(f=>esc(f.n)).join(", ")}</td></tr>${p.sizes?`<tr><th scope="row">Dimensions</th><td>${p.sizes.map(s=>esc(s[0])).join(", ")}</td></tr>`:""}</tbody></table></div></details>
      <details><summary>Livraison et retrait ${IC.plus}</summary><div class="acc-b"><p>Choisissez la livraison à domicile ou le retrait dans l'un de nos showrooms au moment de valider votre commande. Nous vous confirmons ensuite le délai et les modalités.</p></div></details>
    </div>
  </div>
</div>
<section class="related" aria-labelledby="rel-h"><h2 class="h2" id="rel-h">Vous aimerez <span class="serif">aussi</span></h2>${grid(rel,"grid--4")}</section></div>`;
  return [prodFile(p.id), layout({ title:p.name, desc:p.desc, current:"catalogue.html", body })];
}

function pageShowrooms() {
  const body = `<div class="wrap page sr-page">${crumbs([["Accueil","index.html"],["Showrooms"]])}
<div class="page-h"><h1>Nos <span class="serif">showrooms</span></h1><p>Voir les finitions en vrai, comparer les teintes, parler de votre projet : nos showrooms vous accueillent en France et en Belgique.</p></div>
<div class="sr-cards">${D.CONFIG.showrooms.map(s=>`<div class="sr-card">${IC.arch}<span class="flag">${esc(s.country)}</span><h2 style="font-size:24px;font-weight:500;letter-spacing:-.02em">Showroom ${esc(s.country)}</h2>
<dl><dt>Ville</dt><dd>${nd()}</dd><dt>Adresse</dt><dd>${nd()}</dd><dt>Horaires</dt><dd>${nd()}</dd><dt>Téléphone</dt><dd>${nd()}</dd><dt>Itinéraire</dt><dd>${nd()}</dd></dl>
<div class="sr-act"><a href="contact.html">Prendre rendez-vous</a></div></div>`).join("")}</div></div>`;
  return ["showrooms.html", layout({ title:"Nos showrooms", desc:"Les showrooms Maxford Ceramic en France et en Belgique : venez voir et toucher les finitions avant de choisir.", current:"showrooms.html", body })];
}

function pageContact() {
  const body = `<div class="wrap page">${crumbs([["Accueil","index.html"],["Contact"]])}
<div class="page-h"><h1>Contact et <span class="serif">rendez-vous</span></h1><p>Une question sur un produit, un projet de salle de bain ou une visite en showroom : écrivez-nous, nous revenons vers vous pour confirmer.</p></div>
<div class="two">
  <div class="panel"><h2>Nos coordonnées</h2>
    <dl class="coord"><dt>E-mail</dt><dd>${nd()}</dd><dt>Téléphone</dt><dd>${nd()}</dd><dt>WhatsApp</dt><dd>${nd()}</dd></dl>
    <h2>Nos showrooms</h2>
    <dl class="coord">${D.CONFIG.showrooms.map(s=>`<dt>${esc(s.country)}</dt><dd>${nd()}</dd>`).join("")}</dl></div>
  <form class="panel" action="#" aria-labelledby="f-h"><h2 id="f-h">Votre demande</h2>
    <div class="row2"><div class="field"><label for="c-nom">Nom <span class="req" aria-hidden="true">*</span></label><input id="c-nom" name="nom" required autocomplete="name"></div>
    <div class="field"><label for="c-tel">Téléphone</label><input id="c-tel" name="telephone" type="tel" autocomplete="tel"></div></div>
    <div class="field"><label for="c-mail">E-mail <span class="req" aria-hidden="true">*</span></label><input id="c-mail" name="email" type="email" required autocomplete="email"></div>
    <div class="row2"><div class="field"><label for="c-objet">Objet</label><select id="c-objet" name="objet"><option>Rendez-vous en showroom</option><option>Question sur un produit</option><option>Demande de devis</option><option>Autre</option></select></div>
    <div class="field"><label for="c-sr">Showroom</label><select id="c-sr" name="showroom">${D.CONFIG.showrooms.map(s=>`<option>${esc(s.country)}</option>`).join("")}</select></div></div>
    <div class="field"><label for="c-msg">Votre projet</label><textarea id="c-msg" name="message" placeholder="Pièce, dimensions, produits qui vous intéressent, disponibilités…"></textarea></div>
    <button class="btn btn--block" type="submit">Envoyer la demande</button>
  </form>
</div></div>`;
  return ["contact.html", layout({ title:"Contact et rendez-vous", desc:"Contactez Maxford Ceramic ou demandez un rendez-vous dans l'un de nos showrooms, en France et en Belgique.", current:"contact.html", body })];
}

function pageAbout() {
  const body = `<div class="wrap page">${crumbs([["Accueil","index.html"],["À propos"]])}
<div class="page-h"><h1>Maxford Ceramic, la salle de bain haut de gamme <span class="serif">en vente directe</span></h1></div>
<div class="prose">${ABOUT.map(([h,p])=>`<h2>${h}</h2><p>${p}</p>`).join("")}<p style="margin-top:28px"><a class="btn" href="catalogue.html">Découvrir les produits ${IC.arrow}</a></p></div></div>`;
  return ["a-propos.html", layout({ title:"À propos", desc:"Maxford Ceramic, la salle de bain haut de gamme en vente directe, avec des showrooms en France et en Belgique.", current:"", body })];
}

function pageText(file, title, extra="") {
  const body = `<div class="wrap page">${crumbs([["Accueil","index.html"],[title]])}
<div class="page-h"><h1>${esc(title)}</h1></div>
<div class="prose">${extra}<p class="notice">Contenu ${ND.toLowerCase()} pour le moment.</p></div></div>`;
  return [file, layout({ title, desc:`${title} — Maxford Ceramic.`, current:"", body })];
}

/* ---------- images ---------- */
async function renderImages(page) {
  fs.mkdirSync(IMGDIR, { recursive:true });
  const jobs = [];
  for (const p of D.PRODUCTS) {
    const c = cat(p.cat);
    jobs.push({ file:`p-${p.id}.jpg`, w:800, h:800, bg:c.tbg, kind:"art", id:p.id, color:p.finishes[0].c });
    const [w,a,op] = AMB[p.col];
    jobs.push({ file:`s-${p.id}.jpg`, w:800, h:800, bg:w, kind:"scene", o:{ wall:w, light:true, arch:{x:130,y:50,w:340,c:a,op}, items:[{ id:p.id, c:p.finishes[0].c, x:70, y:126, s:460 }] } });
  }
  for (const c of D.CATS) jobs.push({ file:`u-${c.id}.jpg`, w:600, h:600, bg:c.tbg, kind:"art", id:REPP[c.id][0], color:REPP[c.id][1] });
  for (const b of COLB) jobs.push({ file:`${b.img}.jpg`, w:900, h:960, bg:b.bg, kind:"scene", o:b.sc });
  for (const i of INSP) jobs.push({ file:`amb-${i.slug}.jpg`, w:900, h:960, bg:i.sc.wall, kind:"scene", o:i.sc });
  jobs.push({ file:"hero.jpg", w:2000, h:1167, bg:"#EAE2D6", kind:"hero" });
  jobs.push({ file:"og.jpg", w:1200, h:630, bg:"#EAE2D6", kind:"hero" });
  await page.evaluate(() => { document.getElementById("app").innerHTML = ""; });
  for (const j of jobs) {
    await page.evaluate(j => {
      let r = document.getElementById("__r");
      if (!r) { r = document.createElement("div"); r.id = "__r"; document.body.appendChild(r); }
      r.style.cssText = `position:fixed;left:0;top:0;width:${j.w}px;height:${j.h}px;background:${j.bg};z-index:2147483647;overflow:hidden`;
      /* art(), scene(), heroScene() et byId() sont les fonctions du fichier d'origine */
      r.innerHTML = j.kind === "art" ? art(byId(j.id), j.color) : j.kind === "scene" ? scene(j.o) : heroScene();
      const s = r.querySelector("svg"); s.style.width = "100%"; s.style.height = "100%";
    }, j);
    await page.locator("#__r").screenshot({ path:path.join(IMGDIR, j.file), type:"jpeg", quality:86 });
  }
  return jobs.length;
}

/* ---------- exécution ---------- */
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport:{ width:2000, height:1200 } });
  await page.route(/^https?:/, r => r.abort()); // polices et scripts distants inutiles ici
  await page.goto("file://" + SRC);
  D = await page.evaluate(() => ({ CONFIG, CATS, COLLECTIONS, PRODUCTS:PRODUCTS.map(p => ({ ...p })) }));
  const nImg = NO_IMG ? 0 : await renderImages(page);
  await browser.close();

  const byNew = D.PRODUCTS.filter(p=>p.badge==="Nouveau"), byPromo = D.PRODUCTS.filter(p=>p.old);
  const pages = [
    ["index.html", pageHome()],
    listingPage({ file:"catalogue.html", title:"Tous nos produits", desc:"Tout l'univers de la salle de bain, de la douche au carrelage.", crumbItems:[["Accueil","index.html"],["Produits"]], chipsFor:"", list:D.PRODUCTS, current:"catalogue.html" }),
    listingPage({ file:"nouveautes.html", title:"Nouveautés", desc:"Les dernières références arrivées au catalogue.", crumbItems:[["Accueil","index.html"],["Nouveautés"]], chipsFor:"new", list:byNew, current:"nouveautes.html" }),
    listingPage({ file:"fin-de-serie.html", title:"Fin de série", desc:"Des références à prix réduit, dans la limite des stocks disponibles.", crumbItems:[["Accueil","index.html"],["Fin de série"]], chipsFor:"promo", list:byPromo, current:"fin-de-serie.html" }),
    ...Object.keys(D.COLLECTIONS).map(n => listingPage({ file:colFile(n), title:`Collection ${n}`, desc:D.COLLECTIONS[n].desc, crumbItems:[["Accueil","index.html"],["Collections","index.html#collections"],[n]], chipsFor:"", list:D.PRODUCTS.filter(p=>p.col===n), current:"index.html#collections" })),
    ...D.CATS.map(pageCategory),
    ...D.PRODUCTS.map(pageProduct),
    pageShowrooms(), pageContact(), pageAbout(),
    pageText("livraison-retrait.html","Livraison et retrait",`<p>Au moment de la commande, vous choisissez la livraison à domicile ou le retrait dans l'un de nos showrooms. Nous revenons ensuite vers vous pour confirmer la disponibilité, le délai et le règlement.</p><p>Zones, délais et frais de livraison : ${ND.toLowerCase()} pour le moment.</p>`),
    pageText("cgv.html","Conditions générales de vente"),
    pageText("mentions-legales.html","Mentions légales"),
    pageText("confidentialite.html","Politique de confidentialité")
  ];

  for (const f of fs.readdirSync(OUT)) if (f.endsWith(".html")) fs.unlinkSync(path.join(OUT, f));
  for (const [file, html] of pages) fs.writeFileSync(path.join(OUT, file), html);
  console.log(`${pages.length} pages, ${nImg} images → ${path.relative(ROOT, OUT)}/`);
})();
