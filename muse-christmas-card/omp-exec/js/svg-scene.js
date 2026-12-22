(function () {
  function buildScene() {
    var bulbs = [];
    var positions = [
      [300, 190], [340, 195], [380, 190], [320, 225], [360, 225], [300, 260],
      [340, 260], [380, 260], [320, 295], [360, 295], [310, 330], [350, 330],
      [330, 365], [270, 210], [390, 240], [340, 165]
    ];
    var colors = ["#ff5d5d", "#ffd166", "#6ee7a0", "#6ec6ff", "#ff9de2"];
    for (var i = 0; i < positions.length; i++) {
      bulbs.push('<circle class="bulb" cx="' + positions[i][0] + '" cy="' + positions[i][1] +
        '" r="6" fill="' + colors[i % colors.length] + '"/>');
    }
    var ornamentDefs = [
      [315, 210, "url(#goldB)"], [365, 215, "url(#redB)"], [330, 250, "url(#blueB)"],
      [355, 285, "url(#emeraldB)"], [310, 315, "url(#redB)"], [345, 350, "url(#goldB)"]
    ];
    var ornHtml = "";
    for (var j = 0; j < ornamentDefs.length; j++) {
      ornHtml += '<circle class="ornament" cx="' + ornamentDefs[j][0] + '" cy="' + ornamentDefs[j][1] +
        '" r="9" fill="' + ornamentDefs[j][2] + '" stroke="#ffffff" stroke-width="1.5"/>' +
        '<circle cx="' + (ornamentDefs[j][0] - 3) + '" cy="' + (ornamentDefs[j][1] - 3) +
        '" r="2.2" fill="#ffffff" opacity="0.9"/>';
    }
    var emojis = ["🧸", "🎵", "⭐"];
    function present(id, x, y, color, ribbon, emoji) {
      return '<g id="' + id + '" class="present clickable" tabindex="0">' +
        '<rect x="' + x + '" y="' + (y + 18) + '" width="70" height="52" rx="4" fill="' + color + '"/>' +
        '<rect x="' + (x + 30) + '" y="' + (y + 18) + '" width="10" height="52" fill="' + ribbon + '"/>' +
        '<rect x="' + x + '" y="' + (y + 40) + '" width="70" height="10" fill="' + ribbon + '"/>' +
        '<text class="gift-surprise" x="' + (x + 35) + '" y="' + (y + 14) + '" text-anchor="middle" font-size="20">' + emoji + '</text>' +
        '<rect class="lid" x="' + (x - 4) + '" y="' + y + '" width="78" height="14" rx="4" fill="' + ribbon + '"/>' +
        '<rect x="' + (x + 30) + '" y="' + y + '" width="10" height="14" fill="' + color + '"/>' +
        '</g>';
    }
    var svg = '<svg id="holidayScene" viewBox="0 0 900 520" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Holiday winter scene">' +
      '<defs>' +
        '<linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#051329"/><stop offset="0.55" stop-color="#10325d"/><stop offset="1" stop-color="#265980"/></linearGradient>' +
        '<linearGradient id="auroraA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#34d399" stop-opacity="0"/><stop offset="0.35" stop-color="#34d399"/><stop offset="0.7" stop-color="#22d3ee"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></linearGradient>' +
        '<linearGradient id="auroraB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a78bfa" stop-opacity="0"/><stop offset="0.4" stop-color="#a78bfa"/><stop offset="0.75" stop-color="#f472b6"/><stop offset="1" stop-color="#f472b6" stop-opacity="0"/></linearGradient>' +
        '<radialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff7c2"/><stop offset="0.55" stop-color="#fff7c2" stop-opacity="0.55"/><stop offset="1" stop-color="#fff7c2" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="warmGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffb347"/><stop offset="1" stop-color="#f97316" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="hillFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9dbdd9"/><stop offset="1" stop-color="#d3e7f7"/></linearGradient>' +
        '<linearGradient id="hillNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef7fc"/><stop offset="1" stop-color="#ffffff"/></linearGradient>' +
        '<radialGradient id="goldB" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffe98a"/><stop offset="1" stop-color="#d97706"/></radialGradient>' +
        '<radialGradient id="redB" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ff8a8a"/><stop offset="1" stop-color="#c1121f"/></radialGradient>' +
        '<radialGradient id="blueB" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#93d5ff"/><stop offset="1" stop-color="#1d6fd1"/></radialGradient>' +
        '<radialGradient id="emeraldB" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#8df0b8"/><stop offset="1" stop-color="#059669"/></radialGradient>' +
      '</defs>' +
      '<rect width="900" height="520" fill="url(#skyG)"/>' +
      '<path class="aurora-wave" d="M-20 90 Q 150 45 320 85 T 620 70 T 920 110 L 920 145 Q 620 105 320 125 T -20 125 Z" fill="url(#auroraA)" opacity="0.7"/>' +
      '<path class="aurora-wave" d="M-20 150 Q 200 115 420 155 T 920 135 L 920 175 Q 620 160 380 175 T -20 175 Z" fill="url(#auroraB)" opacity="0.55"/>' +
      '<circle class="twinkle" cx="90" cy="60" r="3" fill="#ffffff"/><circle class="twinkle" cx="180" cy="35" r="2.4" fill="#ffffff"/><polygon class="twinkle" points="250,55 253,63 261,66 253,69 250,77 247,69 239,66 247,63" fill="#ffffff"/><circle class="twinkle" cx="330" cy="40" r="2.2" fill="#ffe9a8"/><circle class="twinkle" cx="440" cy="65" r="3" fill="#ffffff"/><polygon class="twinkle" points="520,38 523,46 531,49 523,52 520,60 517,52 509,49 517,46" fill="#ffffff"/><circle class="twinkle" cx="600" cy="55" r="2.4" fill="#ffffff"/><circle class="twinkle" cx="680" cy="35" r="2.2" fill="#ffffff"/><polygon class="twinkle" points="860,40 863,48 871,51 863,54 860,62 857,54 849,51 857,48" fill="#ffffff"/>' +
      '<g id="moon"><circle cx="780" cy="80" r="62" fill="url(#moonGlow)"/><circle cx="780" cy="80" r="38" fill="#ffeeb0"/><circle cx="768" cy="70" r="7" fill="#e8d27a" opacity="0.7"/><circle cx="792" cy="88" r="5" fill="#e8d27a" opacity="0.7"/><circle cx="776" cy="94" r="4" fill="#e8d27a" opacity="0.6"/></g>' +
      '<g fill="#2c4a63" opacity="0.85"><polygon points="40,360 70,285 100,360"/><polygon points="110,370 145,295 180,370"/><polygon points="520,365 555,285 590,365"/><polygon points="600,370 635,295 670,370"/><polygon points="850,360 880,290 910,360"/></g>' +
      '<path d="M0 360 Q 225 325 450 355 T 900 345 L 900 520 L 0 520 Z" fill="url(#hillFar)"/>' +
      '<path d="M0 410 Q 260 375 520 405 T 900 395 L 900 520 L 0 520 Z" fill="url(#hillNear)"/>' +
      '<g id="tree">' +
        '<rect x="328" y="385" width="24" height="80" fill="#6b4226"/><rect x="328" y="385" width="24" height="8" fill="#8a5a34"/>' +
        '<polygon points="340,110 268,225 412,225" fill="#1e7a46"/>' +
        '<polygon points="340,175 248,300 432,300" fill="#256f3e"/>' +
        '<polygon points="340,245 228,375 452,375" fill="#1e7a46"/>' +
        '<polygon points="340,315 208,465 472,465" fill="#256f3e"/>' +
        '<path d="M285 230 Q 340 255 395 230" fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="6 5"/>' +
        '<path d="M260 305 Q 340 335 420 305" fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="6 5"/>' +
        '<path d="M240 380 Q 340 415 440 380" fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="6 5"/>' +
        bulbs.join("") + ornHtml +
        '<polygon id="starTop" class="star-top" points="340,72 347,90 366,90 351,102 357,121 340,109 323,121 329,102 314,90 333,90" fill="#ffd166" stroke="#fff3b0" stroke-width="1.5"/>' +
      '</g>' +
      '<g id="snowman">' +
        '<circle cx="180" cy="410" r="42" fill="#ffffff" stroke="#dbeaf5" stroke-width="2"/>' +
        '<circle cx="180" cy="352" r="30" fill="#ffffff" stroke="#dbeaf5" stroke-width="2"/>' +
        '<rect x="162" y="292" width="36" height="28" fill="#1f2937"/><rect x="150" y="318" width="60" height="7" rx="3" fill="#1f2937"/><rect x="162" y="306" width="36" height="8" fill="#dc2626"/>' +
        '<circle cx="172" cy="344" r="3.5" fill="#222"/><circle cx="188" cy="344" r="3.5" fill="#222"/>' +
        '<polygon points="180,350 212,356 180,362" fill="#f97316"/>' +
        '<path d="M155 368 Q 180 380 205 368 L 205 378 Q 180 390 155 378 Z" fill="#dc2626"/>' +
        '<path d="M195 372 L 210 410 Q 214 422 204 424 Q 194 422 196 408 Z" fill="#dc2626"/>' +
        '<circle cx="165" cy="385" r="3.5" fill="#222"/><circle cx="180" cy="398" r="3.5" fill="#222"/><circle cx="195" cy="385" r="3.5" fill="#222"/>' +
        '<path d="M145 360 L 105 335 M 215 360 L 255 332" stroke="#8b5a2b" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path d="M105 335 l-10 -8 M105 335 l-2 -12 M255 332 l10 -8 M255 332 l3 -12" stroke="#8b5a2b" stroke-width="2.5" stroke-linecap="round"/>' +
      '</g>' +
      '<g id="reindeer">' +
        '<path d="M600 360 Q 585 335 568 330 M585 338 Q 578 325 562 322 M610 358 Q 612 332 628 322 M618 335 Q 630 325 642 324" stroke="#5d3a17" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M600 360 Q 585 335 568 330 M610 358 Q 612 332 628 322" stroke="#5d3a17" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="560" cy="400" rx="42" ry="24" fill="#8b5a2b"/>' +
        '<circle cx="612" cy="374" r="17" fill="#9a6836"/>' +
        '<circle cx="618" cy="369" r="3" fill="#222"/><circle cx="630" cy="369" r="2" fill="#222"/>' +
        '<ellipse cx="625" cy="382" rx="7" ry="6" fill="#ff3b30"/><ellipse cx="623" cy="380" rx="2.2" ry="1.6" fill="#ff9a8a"/>' +
        '<path d="M596 388 Q 612 396 628 388 L 626 400 Q 612 406 598 400 Z" fill="#dc2626"/>' +
        '<circle cx="612" cy="406" r="6" fill="#ffd166" stroke="#b45309" stroke-width="1.5"/>' +
        '<rect x="530" y="418" width="10" height="32" rx="5" fill="#6b4226"/><rect x="548" y="418" width="10" height="32" rx="5" fill="#6b4226"/><rect x="575" y="418" width="10" height="32" rx="5" fill="#6b4226"/><rect x="593" y="418" width="10" height="32" rx="5" fill="#6b4226"/>' +
        '<path d="M520 395 Q 505 390 508 378 Q 518 372 525 382 Q 528 392 520 395 Z" fill="#e8dcc8"/>' +
      '</g>' +
      '<g id="fireplace">' +
        '<circle cx="755" cy="370" r="85" fill="url(#warmGlow)" opacity="0.8"/>' +
        '<rect x="680" y="320" width="150" height="130" fill="#9c4a2f"/>' +
        '<rect x="680" y="320" width="150" height="10" fill="#7a3a24"/><rect x="720" y="320" width="8" height="130" fill="#7a3a24"/><rect x="780" y="320" width="8" height="130" fill="#7a3a24"/>' +
        '<polygon points="665,320 755,262 845,320" fill="#8a4a35"/><polygon points="665,320 755,262 845,320" fill="none" stroke="#eef7fc" stroke-width="6" stroke-linejoin="round"/>' +
        '<rect x="692" y="345" width="34" height="38" rx="3" fill="#ffb347" stroke="#5d3a17" stroke-width="3"/><rect x="692" y="345" width="34" height="38" rx="3" fill="none" stroke="#5d3a17" stroke-width="2"/><path d="M709 345 L 709 383 M 692 364 L 726 364" stroke="#5d3a17" stroke-width="2"/>' +
        '<rect x="784" y="345" width="34" height="38" rx="3" fill="#ffcc66" stroke="#5d3a17" stroke-width="3"/><path d="M801 345 L 801 383 M 784 364 L 818 364" stroke="#5d3a17" stroke-width="2"/>' +
        '<rect x="720" y="278" width="30" height="48" fill="#8a8d91" stroke="#6b7280" stroke-width="2"/><path d="M720 292 L 750 292 M720 306 L 750 306" stroke="#6b7280" stroke-width="2"/>' +
        '<circle class="chimney-smoke" cx="735" cy="262" r="11" fill="#cfdde8" opacity="0.75"/>' +
        '<circle class="chimney-smoke" cx="728" cy="236" r="9" fill="#cfdde8" opacity="0.55"/>' +
        '<circle class="chimney-smoke" cx="740" cy="212" r="7" fill="#cfdde8" opacity="0.4"/>' +
        '<path d="M710 425 L 710 390 Q 710 368 755 368 Q 800 368 800 390 L 800 425 Z" fill="#2b1a12" stroke="#1a0f08" stroke-width="3"/>' +
        '<path class="flame" d="M755 420 Q 740 398 748 378 Q 755 392 762 378 Q 770 398 755 420 Z" fill="#ff9f1c"/>' +
        '<path class="flame" d="M755 420 Q 746 404 752 390 Q 755 398 758 390 Q 764 404 755 420 Z" fill="#ffd166"/>' +
      '</g>' +
      present("present1", 90, 390, "#c0392b", "#ffd166", emojis[0]) +
      present("present2", 470, 395, "#2471a3", "#f9e79f", emojis[1]) +
      present("present3", 650, 390, "#229954", "#fdedec", emojis[2]) +
      '</svg>';
    var mount = document.getElementById("svgMount");
    if (mount) mount.innerHTML = svg;
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildScene);
  } else {
    buildScene();
  }
})();
