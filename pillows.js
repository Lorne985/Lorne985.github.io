// Keep the headboard, mattress footprint and foot of the quilt fixed.
// The two pillows support the heads. A lower fold of the original floral quilt
// overlaps the shoulders as a foreground layer.
const Pillows=(()=>{
  const embraces=['boy','girl','nest','cradle'];
  const names={apart:'分开睡',boy:'男生从后抱',girl:'女生从后抱',nest:'窝在肩头',cradle:'枕在怀里',hands:'牵手睡'};
  const together=activities=>activities.every(a=>a==='sleep'||a==='nap');
  function next(pose,kind){
    if(kind==='hold')return pose==='hands'?'apart':'hands';
    if(kind==='hug')return embraces[embraces.indexOf(pose)+1]||'apart';
    return pose;
  }
  function asset(pose){
    if(pose==='apart')return 'heads';
    if(pose==='hands')return 'sleep';
    if(!embraces.includes(pose))throw Error('UNSUPPORTED_CLIP');
    return 'cuddle'+embraces.indexOf(pose);
  }
  // Small cushions near the headboard. Their lower edge is separate
  // from the turned-back quilt, leaving linen visible under the shoulders.
  const sheet=new Path2D('M498 600 Q519 575 551 547 Q575 524 600 524 L675 516 L762 548 Q814 551 819 592 L805 640 L494 607Z');
  const cushions=[
    ['M596 494 Q602 473 617 464 Q624 459 643 463 L693 474 Q711 477 709 493 L695 530 Q691 545 673 545 Q635 541 605 533 Q584 528 589 515Z',
     'M593 510 Q599 485 617 468 Q624 462 640 465 L693 477 Q705 479 703 489 L688 523 Q684 536 670 536 Q628 533 601 524 Q590 521 593 510Z'],
    ['M695 514 Q701 482 718 483 L786 501 Q810 505 802 526 L787 555 Q780 573 765 571 L696 556 Q679 553 683 537Z',
     'M693 525 Q703 483 718 486 L786 504 Q799 507 797 516 L782 548 Q776 563 764 562 L700 549 Q685 546 687 538Z']
  ].map(pair=>pair.map(d=>new Path2D(d)));
  const seams=new Path2D('M601 491 Q610 472 625 468 Q637 466 656 474 M700 516 Q706 491 719 489 L765 501');
  const creases=new Path2D('M598 517l10-1 M678 525l-6 6 M781 521l6-8 M766 558l-5-6 M708 500l3 4');
  const linenFolds=new Path2D('M544 569q26-9 69-4 M587 541l14 7 M586 544l-12 12 M761 576l-18 10 M789 567l6 9 M789 611l12-20');
  function bedding(d){
    // The quilt rests below their shoulders. Leave a small dip for held hands.
    const edge='M498 599 Q523 571 545 566 C566 560 588 565 608 572'
      +' C634 581 648 '+(588+d)+' 666 '+(590+d)
      +' C687 '+(592+d)+' 707 599 732 602 Q785 609 809 640';
    const front=new Path2D(edge+'L813 699 L494 699Z');
    const fold=new Path2D(edge+' L800 664 Q785 631 728 622 Q689 '+(616+d)+' 662 '+(610+d)
      +' C641 '+(608+d)+' 620 591 588 587 Q536 574 514 603 Q498 619 491 609 Q491 606 498 599Z');
    return {front,fold};
  }
  const folds=[0,6,13].map(bedding);
  const tint='#8a4d3e';
  const lining='#ffe8ca';
  function fill(c,path,color,stroke,w=3){
    c.fillStyle=color;c.fill(path);
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(path)}
  }
  function under(c){
    c.save();
    c.lineCap='round';c.lineJoin='round';
    fill(c,sheet,'#efbb9e','#673628',3.5);
    c.save();c.clip(sheet);
    c.fillStyle='#ffdcc0';c.fill(new Path2D('M496 613Q550 537 610 521L753 530L814 568L782 614L557 571Z'));
    c.strokeStyle='#d7977d';c.lineWidth=2;c.stroke(linenFolds);
    c.restore();
    for(const [rim,face] of cushions){
      c.save();
      c.shadowColor='#843b2859';c.shadowOffsetX=-2;c.shadowOffsetY=4;c.shadowBlur=3;
      fill(c,rim,'#e0a889','#643329',3.6);c.restore();
      fill(c,face,lining);
    }
    c.lineWidth=3;c.strokeStyle='#fff6de';c.stroke(seams);
    c.lineWidth=2;c.strokeStyle='#dfad90';c.stroke(creases);
    c.restore();
  }
  function cover(c,art,pose){
    const {front,fold}=folds[pose==='hands'||pose==='cradle'?2:pose==='girl'||pose==='boy'?1:0];
    c.save();c.clip(front);c.drawImage(art.room,0,0,940,1672);c.restore();
    fill(c,fold,'#ffe9ca',tint,3);
    c.save();c.clip(fold);
    c.fillStyle='#f8d4b8';c.fill(new Path2D('M486 617 Q501 587 545 561 L517 601 Z M801 660 L821 631 L775 611 L756 623Z'));
    c.strokeStyle='#fff7da';c.lineWidth=3;
    c.stroke(new Path2D('M540 576 Q562 563 590 571 M704 603 Q741 607 760 614'));
    c.strokeStyle='#e9bda1';c.lineWidth=2;
    c.stroke(new Path2D('M531 592l13-9 M550 580l-8 9 M766 629l-6-10 M659 623l-6-14'));
    c.restore();
    // The trailing houseplant hangs in front of the turned-down quilt.
    c.save();
    c.clip(new Path2D('M799 619L804 616L819 618L828 619L824 670L787 673L781 663L781 651L788 642L795 639L789 634L789 629L794 623Z'));
    c.drawImage(art.room,0,0,940,1672);
    c.restore();
  }
  // All frame origins sit just behind the fold. No head can float above the wood.
  const reg={boy:[675,606,132,.163],girl:[679,609,132,.20],
    nest:[677,607,132,.218],cradle:[685,606,132,.18],hands:[673,606,125,.202]};
  function portrait(c,img,rect,origin,dy){
    const [x,y,h,angle]=origin;
    const w=Math.round(h*rect[2]/rect[3]);
    c.save();c.translate(x,y+dy);c.rotate(angle);
    c.shadowColor='#803e3266';c.shadowBlur=6;c.shadowOffsetX=-2;c.shadowOffsetY=4;
    c.drawImage(img,...rect,-Math.round(w/2),-h,w,h);c.restore();
  }
  function draw(c,art,time,frame,still){
    c.save();
    under(c);
    const pose=frame.bedPose;
    const breath=still?0:Math.round(Math.sin(time/830));
    const p=frame.progress;
    const brief=frame.action==='pat'||frame.action==='kiss';
    if(brief&&p>=.10&&p<.90){
      const n=(frame.action==='pat'?1:4)+frame.leader;
      const motion=still?0:2*Math.sin(p*Math.PI*(frame.action==='pat'?6:2));
      portrait(c,art.sleep,window.PairAtlas.sleep[n],[674,608,131,.195],Math.round(motion));
    }else if(pose==='apart'){
      portrait(c,art.heads,ExtraAtlas.heads[0],[625,584,111,.19],breath);
      portrait(c,art.heads,ExtraAtlas.heads[2],[723,606,111,.19],still?0:Math.round(Math.sin(time/800+1)));
    }else if(pose==='hands'){
      portrait(c,art.sleep,window.PairAtlas.sleep[3],reg.hands,breath);
    }else{
      const img=art[asset(pose)];
      portrait(c,img,[0,0,img.naturalWidth,img.naturalHeight],reg[pose],breath);
    }
    cover(c,art,brief&&p>=.10&&p<.90?null:pose);
    c.restore();
  }
  return {draw,asset,together,next,names};
})();
