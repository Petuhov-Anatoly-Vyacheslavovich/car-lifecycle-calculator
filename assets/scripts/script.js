    const $ = id => document.getElementById(id);
    const fmt = n => new Intl.NumberFormat('ru-RU').format(Math.round(Number(n) || 0));
    const getVal = id => { const el = $(id); return el ? parseFloat(el.value) || 0 : 0; };
    const setTxt = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    const showNotif = (m, t='success') => { const n=$('notification'); n.textContent=m; n.className=`notification ${t} show`; setTimeout(()=>n.classList.remove('show'), 2500); };

    const toggleOption = id => { const el=$(id); if(el){el.checked=!el.checked; calculate();} };
    const toggleAmortization = tab => { const w=$(`${tab}_amortTableWrapper`), t=$(`${tab}_amortToggle`); if(w)w.classList.toggle('open'); if(t)t.classList.toggle('active'); };
    const toggleHelp = () => {
        const c = $('helpContent');
        const btn = $('helpBtn');
        c.classList.toggle('open');
        btn.textContent = c.classList.contains('open') ? 'Свернуть' : 'Развернуть';
        updateHelp(document.querySelector('.tab-btn.active')?.dataset.tab || 'buy');
    };

    // ===== ДЕТАЛИ =====
    let parts = [];
    let partId = 0;

    function addPart(type) {
        parts.push({ id: ++partId, type, name: '', price: 0, qty: 1 });
        renderParts();
    }

    function removePart(id) {
        parts = parts.filter(p => p.id !== id);
        renderParts();
        calculate();
    }

    function clearParts() {
        parts = [];
        renderParts();
        calculate();
        showNotif('🗑️ Список деталей очищен', 'info');
    }

    function updatePartData(id, field, value) {
        const p = parts.find(p => p.id === id);
        if (p) {
            p[field] = field === 'name' ? value : parseFloat(value) || 0;
            calcPartsTotals();
        }
    }

    function renderParts() {
        const buyList = $('buyPartsList');
        const sellList = $('sellPartsList');
        buyList.innerHTML = '';
        sellList.innerHTML = '';

        parts.forEach(p => {
            const html = `
                <div class="part-row">
                    <input type="text" placeholder="Название" value="${p.name}" oninput="updatePartData(${p.id},'name',this.value)">
                    <input type="number" placeholder="Цена" value="${p.price}" min="0" step="100" oninput="updatePartData(${p.id},'price',this.value)">
                    <input type="number" placeholder="Кол" value="${p.qty}" min="1" step="1" oninput="updatePartData(${p.id},'qty',this.value)">
                    <button class="part-remove" onclick="removePart(${p.id})">×</button>
                </div>
            `;
            if (p.type === 'buy') buyList.insertAdjacentHTML('beforeend', html);
            else sellList.insertAdjacentHTML('beforeend', html);
        });
        calcPartsTotals();
    }

    function getPartsTotals() {
        let buy = 0, sell = 0;
        parts.forEach(p => {
            const total = Math.max(0, p.price) * Math.max(1, Math.floor(p.qty));
            if (p.type === 'buy') buy += total;
            else sell += total;
        });
        return { buy, sell, net: sell - buy };
    }

    function calcPartsTotals() {
        const t = getPartsTotals();
        setTxt('partsBuyTotal', fmt(t.buy) + ' ₽');
        setTxt('partsSellTotal', fmt(t.sell) + ' ₽');
        setTxt('partsNetTotal', fmt(t.net) + ' ₽');
        calculate(); // propagate to main tabs
    }

    // ===== ОСНОВНЫЕ РАСЧЁТЫ =====
    function calculate() {
        calcBuy(); calcSell();
    }

    function calcBuy() {
        const p=getVal('buy_carPrice'), dp=getVal('buy_downPayment'), r=getVal('buy_interestRate');
        const ty=parseInt($('buy_loanTerm').value)||0, tm=ty*12, loan=Math.max(0,p-dp), mr=r/100/12;
        const pt=$('buy_paymentType').value, ke=$('buy_kaskoToggle').checked, le=$('buy_lifeInsuranceToggle').checked;
        const osago=getVal('buy_osago'), kasko=getVal('buy_kasko'), lc=loan>0&&le?loan*0.015:0;
        const ti=osago+(ke?kasko:0)+lc;
        setTxt('buy_lifeInsuranceDisplay', fmt(loan*0.015)+' ₽');
        const oe=getVal('buy_registration')+getVal('buy_delivery')+getVal('buy_commission') + getPartsTotals().buy; // + улучшения
        const yt=getVal('buy_tax'), ym=getVal('buy_maintenance');
        let mp=0, tp=0, tInt=0, sc=[];
        if(loan>0&&tm>0){
            if(pt==='annuity'){
                if(mr===0) mp=loan/tm; else mp=loan*(mr*Math.pow(1+mr,tm))/(Math.pow(1+mr,tm)-1);
                tp=mp*tm; tInt=tp-loan; let b=loan;
                for(let i=1;i<=tm;i++){const ip=b*mr, pp=mp-ip; b-=pp; sc.push({m:i,p:mp,pr:pp,in:ip,b:Math.max(0,b)});}
            } else {
                const pp=loan/tm; let b=loan;
                for(let i=1;i<=tm;i++){const ip=b*mr, pay=pp+ip; b-=pp; tp+=pay; tInt+=ip; if(i===1) mp=pay; sc.push({m:i,p:pay,pr:pp,in:ip,b:Math.max(0,b)});}
            }
        }
        const tc=dp+tp+(ti*ty)+oe+(yt*ty)+(ym*ty), cc=p+(ti*ty)+oe+(yt*ty)+(ym*ty), ce=tc-cc;
        const has=p>0&&tm>0;
        $('buy_placeholder').style.display=has?'none':'block';
        ['buy_resultsGrid','buy_progressSection','buy_compareSection','buy_amortSection'].forEach(id=>$(id).style.display=has?'block':'none');
        $('buy_resultsGrid').style.display=has?'grid':'none';
        if(!has) return;
        const er=loan>0?(tInt/loan*100).toFixed(1):0, cpm=tc/tm;
        $('buy_resultsGrid').innerHTML=`
            <div class="result-item highlight"><div class="result-icon">💳</div><div class="result-label">Платёж</div><div class="result-value">${fmt(mp)} ₽</div><div class="result-sub">${pt==='diff'?'Первый':'Равный'}</div></div>
            <div class="result-item accent"><div class="result-icon">📦</div><div class="result-label">Кредит</div><div class="result-value">${fmt(loan)} ₽</div><div class="result-sub">Взнос: ${fmt(dp)} ₽</div></div>
            <div class="result-item danger"><div class="result-icon">📈</div><div class="result-label">Переплата</div><div class="result-value">${fmt(tInt)} ₽</div><div class="result-sub">${er}% от кредита</div></div>
            <div class="result-item success"><div class="result-icon">🏷️</div><div class="result-label">Всего с деталями</div><div class="result-value">${fmt(tc)} ₽</div><div class="result-sub">${ty} лет</div></div>
            <div class="result-item"><div class="result-icon">🔧</div><div class="result-label">Улучшения</div><div class="result-value">${fmt(getPartsTotals().buy)} ₽</div><div class="result-sub">Добавлено к бюджету</div></div>
            <div class="result-item"><div class="result-icon">🛡️</div><div class="result-label">Страховка/год</div><div class="result-value">${fmt(ti)} ₽</div><div class="result-sub">Всего: ${fmt(ti*ty)} ₽</div></div>
            <div class="result-item"><div class="result-icon">💰</div><div class="result-label">Стоимость/мес</div><div class="result-value">${fmt(cpm)} ₽</div><div class="result-sub">Все расходы</div></div>`;
        const ta=p+tInt+(ti*ty)+oe;
        $('buy_progressBar').innerHTML=`<div class="progress-segment seg-price" style="width:${Math.max(0,p/ta*100)}%">${(p/ta*100)>8?fmtShort(p):''}</div><div class="progress-segment seg-interest" style="width:${Math.max(0,tInt/ta*100)}%">${(tInt/ta*100)>5?fmtShort(tInt):''}</div><div class="progress-segment seg-insurance" style="width:${Math.max(0,ti*ty/ta*100)}%">${(ti*ty/ta*100)>5?fmtShort(ti*ty):''}</div><div class="progress-segment seg-other" style="width:${Math.max(0,oe/ta*100)}%">${(oe/ta*100)>5?fmtShort(oe):''}</div>`;
        $('buy_compareGrid').innerHTML=`<div class="compare-card credit"><h4>🏦 Кредит</h4><div class="compare-value">${fmt(tc)} ₽</div><div class="compare-detail">Итого за ${ty} лет</div></div><div class="compare-card cash"><h4>💵 Наличные</h4><div class="compare-value">${fmt(cc)} ₽</div><div class="compare-detail">Экономия: ${fmt(Math.max(0,ce))} ₽</div></div>`;
        const ab=$('buy_amortBody'); ab.innerHTML=''; const st=tm<=24?1:tm<=48?2:3;
        sc.forEach((r,i)=>{if((i+1)%st===0||i===sc.length-1||i===0) ab.innerHTML+=`<tr><td>${r.m}</td><td>${fmt(r.p)} ₽</td><td>${fmt(r.pr)} ₽</td><td>${fmt(r.in)} ₽</td><td>${fmt(r.b)} ₽</td></tr>`;});
    }

    function calcSell() {
        const sp=getVal('sell_price'), bp=getVal('sell_buyPrice'), by=parseInt($('sell_buyYear').value)||0;
        const ow=parseInt($('sell_owned').value)||0;
        const cp=getVal('sell_commissionPercent'), pr=getVal('sell_prep'), oc=getVal('sell_otherCost');
        const comm=sp*(cp/100), costs=comm+pr+oc + getPartsTotals().sell; // + продажа запчастей как доход? Нет, выручка добавляется к net. Исправим логику ниже.
        
        let tax=0, tb=0, dm='—'; const deduction=$('sell_deduction').value;
        if(ow>=3){tax=0;dm='Без налога (владение ≥ 3 лет)';}
        else if(sp<=bp){tax=0;dm='Нет налога (продано ≤ покупки)';}
        else{
            const pStd=Math.max(0,sp-250000), tStd=pStd*0.13; const pExp=Math.max(0,sp-bp); // упрощено
            if(deduction==='auto'){if(tExp<=tStd){tax=tExp;tb=pExp;dm='По расходам (выгоднее)';}else{tax=tStd;tb=pStd;dm='Стандартный вычет 250 тыс';}}
            else if(deduction==='standard'){tax=tStd;tb=pStd;dm='Стандартный вычет 250 000 ₽';}
            else{tax=tExp;tb=pExp;dm='По расходам (покупка)';}
        }
        const partsData = getPartsTotals();
        const net = sp - costs + partsData.sell; // выручка от запчастей идёт в плюс
        const profit = net - bp;
        const roi = bp>0?(profit/bp*100):0;
        const has=sp>0;
        $('sell_placeholder').style.display=has?'none':'block';
        ['sell_resultsGrid','sell_taxSection','sell_progressSection','sell_compareSection'].forEach(id=>$(id).style.display=has?'block':'none');
        $('sell_resultsGrid').style.display=has?'grid':'none';
        if(!has) return;
        $('sell_resultsGrid').innerHTML=`
            <div class="result-item highlight"><div class="result-icon">💵</div><div class="result-label">Чистыми на руки</div><div class="result-value">${fmt(net)} ₽</div><div class="result-sub">Включая продажу запчастей</div></div>
            <div class="result-item accent"><div class="result-icon">📈</div><div class="result-label">Прибыль / Убыток</div><div class="result-value">${fmt(profit)} ₽</div><div class="result-sub">ROI: ${roi.toFixed(1)}%</div></div>
            <div class="result-item danger"><div class="result-icon">🏛️</div><div class="result-label">НДФЛ (13%)</div><div class="result-value">${fmt(tax)} ₽</div><div class="result-sub">${dm}</div></div>
            <div class="result-item success"><div class="result-icon">💳</div><div class="result-label">Расходы + запчасти</div><div class="result-value">${fmt(costs - partsData.sell)} ₽</div><div class="result-sub">Подготовка, комиссия, запчасти</div></div>`;
        $('sell_taxInfo').innerHTML=`<strong>Метод:</strong> ${dm}<br><strong>Налоговая база:</strong> ${fmt(tb)} ₽<br><strong>Ставка:</strong> 13% (НДФЛ)<br><strong>Итого к уплате:</strong> ${fmt(tax)} ₽<br><em style="color:var(--text-muted);">* При владении авто ≥ 3 лет налог не платится. Продажа запчастей облагается НДФЛ отдельно при превышении 250 тыс в год.</em>`;
        const ta=bp+Math.max(0,costs-partsData.sell)+tax+Math.max(0,profit);
        $('sell_progressBar').innerHTML=`<div class="progress-segment seg-price" style="width:${bp/ta*100}%">${(bp/ta*100)>8?fmtShort(bp):''}</div><div class="progress-segment seg-costs" style="width:${Math.max(0,costs-partsData.sell)/ta*100}%">${((costs-partsData.sell)/ta*100)>5?fmtShort(costs-partsData.sell):''}</div><div class="progress-segment seg-tax" style="width:${tax/ta*100}%">${(tax/ta*100)>5?fmtShort(tax):''}</div><div class="progress-segment seg-other" style="width:${Math.max(0,profit)/ta*100}%">${(Math.max(0,profit)/ta*100)>5?fmtShort(Math.max(0,profit)):''}</div>`;
        const stdD=Math.max(0,(sp-250000)*0.13), expD=Math.max(0,(sp-bp)*0.13);
        $('sell_compareGrid').innerHTML=`<div class="compare-card credit"><h4>📑 Стд. вычет</h4><div class="compare-value">${fmt(stdD)} ₽</div><div class="compare-detail">Налог (цена - 250 тыс)</div></div><div class="compare-card cash"><h4>📊 По расходам</h4><div class="compare-value">${fmt(expD)} ₽</div><div class="compare-detail">Налог (цена - покупка)</div></div>`;
    }

    function resetForm(tab) {
        const inputs = document.querySelectorAll('input[type="number"], input[type="range"], input[type="text"]');
        inputs.forEach(el => { if (el.id.startsWith(tab + '_') || tab === 'all') el.value = 0; });
        document.querySelectorAll('input[type="checkbox"]').forEach(el => el.checked = false);
        $('sell_deduction').value = 'auto'; $('buy_paymentType').value = 'annuity';
        setTxt('buy_priceDisplay','0 ₽'); setTxt('buy_downPaymentDisplay','0 ₽'); setTxt('buy_downPercentDisplay','0%'); setTxt('buy_rateDisplay','0%'); setTxt('buy_termDisplay','—');
        setTxt('sell_priceDisplay','0 ₽'); setTxt('sell_buyPriceDisplay','0 ₽'); setTxt('sell_ownedDisplay','—'); setTxt('buy_lifeInsuranceDisplay','0 ₽'); setTxt('buy_maxDownLabel','0');
        if(tab==='parts') clearParts();
        calculate(); showNotif('🗑️ Форма сброшена', 'info');
    }

    function updateHelp(tab) {
        const g=$('helpGrid'); if(!g) return;
        if(tab==='buy'){
            g.innerHTML=`<div class="help-block"><h4>💰 Взнос и ставка</h4><p>Чем выше взнос и ниже срок, тем меньше переплата.</p><div class="help-tip"><strong>Совет:</strong> Взнос 20-30% оптимален для баланса платёжа и ставки.</div></div><div class="help-block"><h4>🔧 Детали/Улучшения</h4><p>Добавляйте детали во вкладке «Детали». Их стоимость автоматически включается в общий бюджет покупки.</p></div><div class="help-block"><h4>🛡️ Страхование</h4><p>КАСКО часто обязательно при кредите. Страхование жизни снижает ставку.</p></div><div class="help-block"><h4>📋 Скрытые расходы</h4><p>Не забывайте про налог, ТО, регистрацию. Они могут составлять 5-10% от бюджета в год.</p></div>`;
        } else if(tab==='sell'){
            g.innerHTML=`<div class="help-block"><h4>📑 НДФЛ 13%</h4><p>Платится, если владели < 3 лет и продали дороже покупки.</p><div class="help-tip"><strong>Важно:</strong> Декларацию 3-НДФЛ нужно подать до 30 апреля следующего года.</div></div><div class="help-block"><h4>💸 Продажа запчастей</h4><p>Выручка от продажи ненужных деталей автоматически добавляется к чистому доходу.</p></div><div class="help-block"><h4>🤖 Авто-расчёт срока</h4><p>Укажите год покупки, калькулятор сам считает 2026 - год покупки.</p></div>`;
        } else {
            g.innerHTML=`<div class="help-block"><h4>📦 Как добавлять детали</h4><p>Нажмите «+ Добавить деталь», введите название, цену и количество. Список обновляется мгновенно.</p><div class="help-tip"><strong>Совет:</strong> Указывайте реальные цены покупки/продажи для точного расчёта бюджета.</div></div><div class="help-block"><h4>🔗 Интеграция с расчётами</h4><p>Затраты на улучшения учитываются во вкладке «Покупка». Выручка от запчастей добавляется к доходу во вкладке «Продажа».</p></div><div class="help-block"><h4>🧮 Удаление и очистка</h4><p>Нажмите «×» рядом с деталью для удаления или «Очистить список» для полного сброса.</p></div>`;
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        // Вкладки
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                btn.classList.add('active');
                const tab = btn.dataset.tab;
                $(`tab-${tab}`).classList.add('active');
                updateHelp(tab);
            });
        });

        // Покупка: Цена ↔ Ползунок
        const bpInp=$('buy_carPrice'), bpRng=$('buy_carPriceRange');
        bpInp.addEventListener('input', ()=>{bpRng.value=bpInp.value; setTxt('buy_priceDisplay',fmt(bpInp.value)+' ₽'); calculate();});
        bpRng.addEventListener('input', ()=>{bpInp.value=bpRng.value; setTxt('buy_priceDisplay',fmt(bpRng.value)+' ₽'); calculate();});

        // Покупка: Взнос ↔ Ползунок ↔ %
        const dpInp=$('buy_downPayment'), dpRng=$('buy_downPaymentRange'), dpPct=$('buy_downPercent');
        function updateDp(){const p=getVal('buy_carPrice'), dp=getVal('buy_downPayment'); setTxt('buy_downPaymentDisplay',fmt(dp)+' ₽'); setTxt('buy_maxDownLabel',fmt(p)); if(p>0){const pct=Math.min(90,Math.round((dp/p)*100)); dpPct.value=pct; setTxt('buy_downPercentDisplay',pct+'%');}else{dpPct.value=0; setTxt('buy_downPercentDisplay','0%');}}
        dpInp.addEventListener('input', ()=>{dpRng.value=dpInp.value; updateDp(); calculate();});
        dpRng.addEventListener('input', ()=>{dpInp.value=dpRng.value; updateDp(); calculate();});
        dpPct.addEventListener('input', ()=>{const p=getVal('buy_carPrice'); dpInp.value=Math.round(p*(parseInt(dpPct.value)||0)/100); dpRng.value=dpInp.value; updateDp(); calculate();});
        $('buy_carPrice').addEventListener('input', updateDp);

        // Покупка: Ставка и Срок
        $('buy_interestRate').addEventListener('input', function(){setTxt('buy_rateDisplay',this.value+'%'); calculate();});
        $('buy_loanTerm').addEventListener('input', function(){const v=parseInt(this.value)||0; setTxt('buy_termDisplay', v>0?v+(v===1?' год':v<5?' года':' лет'):'—'); calculate();});

        // Покупка: Остальные инпуты
        ['buy_osago','buy_kasko','buy_registration','buy_delivery','buy_commission','buy_tax','buy_maintenance','buy_paymentType'].forEach(id=>{
            const el=$(id); if(el) el.addEventListener('input', calculate);
        });

        // Продажа: Авто-срок
        const yrI=$('sell_buyYear'), ownI=$('sell_owned'), ownD=$('sell_ownedDisplay'), autoC=$('sell_autoOwned');
        function updOwned(){
            if(autoC.checked){const y=parseInt(yrI.value)||0; const ow=y>0?2026-y:0; ownI.value=ow; ownD.textContent=ow>0?ow+' лет':'—';}
            else{ownD.textContent=(parseInt(ownI.value)||0)+' лет';}
            calculate();
        }
        yrI.addEventListener('input', updOwned);
        ownI.addEventListener('input', ()=>{if(!autoC.checked) updOwned();});
        autoC.addEventListener('change', updOwned);

        // Продажа: Инпуты
        ['sell_price','sell_buyPrice','sell_commissionPercent','sell_prep','sell_otherCost','sell_deduction'].forEach(id=>{
            const el=$(id);
            if(el) el.addEventListener('input', () => {
                if(id==='sell_price') setTxt('sell_priceDisplay', fmt(getVal('sell_price'))+' ₽');
                if(id==='sell_buyPrice') setTxt('sell_buyPriceDisplay', fmt(getVal('sell_buyPrice'))+' ₽');
                calculate();
            });
            if(id==='sell_deduction') el.addEventListener('change', calculate);
        });

        // Инициализация
        renderParts();
        updateHelp('buy');
        calculate();
    });
