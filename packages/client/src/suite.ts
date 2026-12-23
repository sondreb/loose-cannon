import "./suite.css";

// The server owns the booking and the room layer. Mount this once per booking,
// so snapshots can't restart the shot. The normal close button skips every beat.
export function renderSuite(modal:HTMLElement,active:boolean){
  const current=modal.querySelector("#suiteScene");
  modal.classList.toggle("in-suite",active);
  if(!active){current?.remove();return;}
  if(current)return;
  const scene=document.createElement("div");
  scene.id="suiteScene";
  scene.innerHTML=`
    <div class="suite-film" role="img" aria-label="The couple lean in. The curtains close. A Do Not Disturb sign rattles until dawn.">
      <div class="suite-night"></div>
      <div class="suite-rain"></div>
      <svg class="suite-shadows" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g class="suite-guest">
          <path d="M80 565Q119 388 224 354L305 310L309 271Q236 193 278 111Q269 74 331 77Q396 35 454 105L435 112Q448 122 449 149L448 170L466 194Q469 201 452 205L458 215L453 220L456 225L444 236Q450 258 431 260L389 257L382 304Q468 384 476 557Z"/>
          <path d="M106 547Q109 374 268 337L294 306L377 321L404 300L458 440L484 548Z" fill="#100c18"/>
          <path d="M306 330L366 362L423 485L341 395L361 384L308 368Z" fill="#352034"/>
        </g>
        <g class="suite-host">
          <path d="M549 271Q523 276 512 267L511 250L495 244L499 238L493 231L500 222Q480 219 488 209L503 188L510 156Q523 101 575 99Q674 97 671 215Q654 254 609 270L612 317Q620 335 691 362Q775 385 795 556H451Q436 448 473 389Q488 372 549 332Z"/>
          <path d="M508 166Q483 95 559 80Q622 56 663 115Q709 135 692 196Q723 247 695 283Q743 320 715 357Q764 359 748 399L703 417Q656 386 648 349Q581 311 596 240Q551 236 547 197L557 156Q527 151 508 166Z"/>
          <path d="M510 149Q538 88 597 104Q554 106 510 149M657 138Q699 199 655 229Q687 193 657 138" fill="#18434a"/>
          <path d="M461 553L470 413L519 364L547 341L544 384L679 361L727 417L776 557Z" fill="#400f21"/>
          <path d="M557 220L560 251L568 242Z" fill="#e09957"/>
        </g>
      </svg>
      <div class="suite-drape left"></div><div class="suite-drape right"></div>
      <div class="suite-privacy"><span>★ &nbsp; 12 &nbsp; ★</span><strong>Do not<br>disturb</strong><span>LAST RESORT</span></div>
      <div class="suite-dawn"></div>
      <div class="suite-heading"><b>LAST RESORT</b> &nbsp; / &nbsp; ROOM 12</div>
      <div class="suite-ending">The night clerk sends up coffee.<br><em>And a noise complaint.</em></div>
    </div>`;
  modal.querySelector(".dialogue-body")!.prepend(scene);
}
