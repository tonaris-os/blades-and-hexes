const number = value => value.toLocaleString('zh-TW');

export function mountTeleport({ loot, travel }) {
  const pane = document.getElementById('npc-teleport');
  const wallet = document.getElementById('teleport-wallet');
  const destinations = document.getElementById('teleport-destinations');
  const quote = document.getElementById('teleport-quote');
  const status = document.getElementById('teleport-status');
  const confirm = document.getElementById('teleport-confirm');
  let routes = [], selected;

  function refresh() {
    if (pane.hidden) return;
    wallet.textContent = number(loot.wallet);
    confirm.disabled = !selected;
    quote.textContent = selected ? '前往' + selected.town.name + '需 ' + number(selected.fee) + ' 枚' : '請選擇目的地';
  }

  destinations.addEventListener('click', event => {
    const button = event.target.closest('[data-teleport-town]');
    if (!button) return;
    const route=routes.find(entry=>entry.town.id===button.dataset.teleportTown&&!entry.locked&&!entry.current);
    if (!route) return;
    destinations.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    selected = route;
    status.textContent = '';
    refresh();
  });

  confirm.addEventListener('click', () => {
    if (pane.hidden || !selected) return;
    const result = travel(selected.town.id);
    if (result === 'success') {
      hide();
      return;
    }
    status.textContent = {
      funds: '潮紋幣不足，需要 ' + number(selected.fee) + ' 枚。',
      storage: '存檔失敗，傳送未完成。',
      unavailable: '目前無法傳送至這個城鎮。',
    }[result] ?? '目前無法傳送。';
    refresh();
  });

  function hide() {
    pane.hidden = true;
    selected = undefined;
    routes = [];
  }

  return {
    show(options,harbor=false) {
      document.getElementById('teleport-title').textContent=harbor?'群島傳送陣':'城鎮傳送';
      routes = options;
      selected = undefined;
      status.textContent = '';
      destinations.replaceChildren(...routes.map(({town,fee,locked,level,current})=>{
        const button = document.createElement('button');
        button.className = 'teleport-destination';
        button.type = 'button';
        button.dataset.teleportTown=town.id;button.disabled=Boolean(locked||current);
        button.setAttribute('aria-pressed', 'false');
        const name = document.createElement('strong');
        name.textContent = town.name;
        const cost = document.createElement('small');
        cost.textContent=current?'目前所在':('建議 Lv.'+level+' · '+number(fee)+' 枚'+(locked?' · 尚未解鎖':''));
        button.append(name, cost);
        return button;
      }));
      destinations.scrollTop = 0;
      pane.hidden = false;
      refresh();
    },
    hide,
    refresh,
  };
}

