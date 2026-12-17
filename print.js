// Measure the same fixed-width sheets for the table of contents and for printing.
(() => {
  const book=document.createElement('div');
  book.id='print-book';
  document.body.append(book);
  function build() {
    book.replaceChildren();
    book.classList.add('measuring');
    let page=0;
    function sheet() {
      const paper=document.createElement('section');
      paper.className='sheet';
      const body=document.createElement('div');
      body.className='sheet-body';
      const footer=document.createElement('footer');
      footer.textContent='第 '+(++page)+' 页';
      paper.append(body,footer);
      book.append(paper);
      return body;
    }
    const cover=sheet();
    cover.innerHTML='<h1>机械设计课程设计说明书</h1><h2>胶带运输机单级斜齿圆柱齿轮减速器</h2><p></p><p>学院 __________　专业 __________</p><p>姓名 __________　学号 __________</p><p>指导教师 __________　日期 __________</p>';
    cover.querySelector('p').textContent=document.querySelector('.hero-meta').textContent;
    const toc=sheet();
    toc.innerHTML='<h2>目录</h2>';
    for (const chapter of document.querySelectorAll('#report .chapter')) {
      let body=sheet();
      const entry=document.createElement('p');
      entry.className='toc-row';
      entry.append(chapter.querySelector('h2').textContent,Object.assign(document.createElement('span'),{textContent:String(page)}));
      toc.append(entry);
      function add(el) {
        body.append(el);
        if(body.scrollHeight>body.clientHeight+1 && body.childElementCount>1) {
          const previous=el.previousElementSibling;
          body=sheet();
          if(previous.matches('.strength-step,.check-title')) body.append(previous);
          body.append(el);
        }
      }
      for (const node of chapter.children) {
        if(node.matches('.decision-panel,.no-print')) continue;
        if(node.matches('.table-wrap')) {
          let table;
          function start() {
            table=document.createElement('table');
            table.append(node.querySelector('thead').cloneNode(true),document.createElement('tbody'));
            body.append(table);
          }
          start();
          for(const row of node.querySelectorAll('tbody tr')) {
            const copy=row.cloneNode(true);
            table.tBodies[0].append(copy);
            if(body.scrollHeight>body.clientHeight+1) {
              copy.remove();
              if(!table.tBodies[0].rows.length) table.remove();
              body=sheet();start();table.tBodies[0].append(copy);
            }
          }
        } else if(node.matches('.equations')) {
          for (const line of node.children) add(line.cloneNode(true));
        } else if(node.matches('figure')) {
          const clone=node.cloneNode(true);
          const img=new Image();
          img.src=node.querySelector('canvas').toDataURL();
          img.width=node.querySelector('canvas').width;
          img.height=node.querySelector('canvas').height;
          clone.querySelector('canvas').replaceWith(img);
          add(clone);
        } else add(node.cloneNode(true));
      }
    }
    book.classList.remove('measuring');
  }
  window.addEventListener('beforeprint',build);
})();
