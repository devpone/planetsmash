// A local shopping list for telephone or WhatsApp enquiries. Nothing is sent automatically.
(() => {
  const menu = document.querySelector('#speisekarte');
  if (!menu) return;

  const phone = '4916092870140';
  const key = 'planet-smashburger-call-cart';
  const money = cents => new Intl.NumberFormat('de-DE', {style:'currency', currency:'EUR'}).format(cents / 100);
  const sauces = ['Area 51', 'Roswell BBQ', 'Planet Mac', 'Käsesauce', 'Käsesoße scharf', 'Joppiesauce', 'Mayonnaise', 'Ketchup', 'Trüffelmayonnaise'];
  const drinks = ['Cola', 'Cola Zero', 'Fanta', 'Fanta Exotic', 'Sprite', 'Wasser mit Kohlensäure', 'Wasser ohne Kohlensäure'];
  // Use the same free sauce choices as the standalone burger builder.
  const burgerSauces = ['Area 51', 'Planet Mac', 'Roswell BBQ', 'Käsesoße', 'Käsesoße scharf',
    'Trüffelmayonnaise', 'Joppiesoße', 'Mayonnaise', 'Ketchup', 'Grüne Chili-Soße', 'Keine Burgersoße'];
  const standardBurgerSauce = {
    'Classic Cheese': 'Area 51',
    'Chili Cheese': 'Area 51',
    'Bacon BBQ': 'Roswell BBQ',
    'Galactic Potato': 'Planet Mac',
    'Con Carne': 'Area 51',
    'Planet Mac Burger': 'Planet Mac',
    'Bacon & Egg': 'Roswell BBQ'
  };
  let items = [];
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) items = saved.filter(item => typeof item.name === 'string' && Number.isInteger(item.price) && Number.isInteger(item.quantity) && item.quantity > 0).slice(0, 50).map(item => {
      // Correct carts saved before the Veggie surcharge was applied to extra patties.
      const extra = item.detail?.match(/(?:^| · )([1-5]) extra Patty(?= · |$)/);
      let corrected = item;
      if (item.detail?.includes('Veggie-Patty') && extra) {
        corrected = {...item, price: item.price + Number(extra[1]) * 100,
          detail: item.detail.replace(extra[0], extra[0].replace('extra Patty', Number(extra[1]) === 1 ? 'extra Veggie-Patty' : 'extra Veggie-Patties'))};
      }
      const hasCan = drinks.includes(corrected.name) || ['Mit Kohlensäure', 'Ohne Kohlensäure'].includes(corrected.name)
        || corrected.detail?.includes('Menü mit Pommes, ');
      if (hasCan && !corrected.depositIncluded) {
        corrected = {...corrected, price: corrected.price + 25, depositIncluded: true,
          detail: [corrected.detail, 'inkl. 0,25 € Pfand'].filter(Boolean).join(' · ')};
      }
      return corrected;
    });
  } catch (_) { /* Browsers with disabled storage can still use the cart. */ }

  const tr = value => window.PSB_I18N?.t(value) || value;
  const localDetail = value => value.split(' · ').map(part => {
    if (part.startsWith('Menü mit Pommes, ')) return tr('Menü mit Pommes') + ', ' + part.slice(17).split(', ').map(tr).join(', ');
    const extra = part.match(/^(\d+) extra (Veggie-Patty|Veggie-Patties|Patty)$/);
    return extra ? extra[1] + ' ' + tr('extra ' + extra[2]) : tr(part);
  }).join(' · ');
  const price = text => {
    const match = String(text || '').match(/\d+(?:[.,]\d{1,2})?/);
    if (!match) return null;
    const cents = Math.round(Number(match[0].replace(',', '.')) * 100);
    return Number.isFinite(cents) ? cents : null;
  };
  const addText = (parent, tag, value, className) => {
    const node = document.createElement(tag);
    node.textContent = value;
    if (className) node.className = className;
    parent.append(node);
    return node;
  };
  const persist = () => {
    try { localStorage.setItem(key, JSON.stringify(items)); } catch (_) {}
    render();
  };

  // Shared entry point for the burger builder and the existing shopping list.
  window.PSB_CART = {
    add(item) {
      if (typeof item.name !== 'string' || typeof item.detail !== 'string' || !Number.isInteger(item.price) || item.price < 0) return false;
      const match = items.find(saved => saved.name === item.name && saved.detail === item.detail && saved.price === item.price);
      if (match) match.quantity += 1;
      else items.push({...item, quantity: 1, depositIncluded: false});
      persist();
      bar.querySelector('button').focus();
      return true;
    }
  };

  const bar = document.createElement('div');
  bar.className = 'order-bar';
  bar.hidden = true;
  bar.innerHTML = '<button type="button" class="order-bar-button" aria-haspopup="dialog">Warenkorb ansehen <span data-order-count></span></button><strong data-order-sum></strong>';
  document.body.append(bar);

  const dialog = document.createElement('dialog');
  dialog.className = 'order-dialog';
  dialog.setAttribute('aria-labelledby', 'order-title');
  document.body.append(dialog);

  const chooser = document.createElement('dialog');
  chooser.className = 'order-dialog order-chooser';
  chooser.setAttribute('aria-labelledby', 'choice-title');
  document.body.append(chooser);

  const closeButton = target => {
    const button = addText(target, 'button', 'Schließen ×', 'order-close');
    button.type = 'button';
    button.addEventListener('click', () => target.close());
  };

  function selectField(form, label, choices) {
    const wrapper = addText(form, 'label', label, 'order-field');
    const select = document.createElement('select');
    for (const option of choices) {
      const child = document.createElement('option');
      child.value = option;
      child.textContent = option;
      select.append(child);
    }
    wrapper.append(select);
    return select;
  }

  function openChooser(row) {
    chooser.replaceChildren();
    closeButton(chooser);
    const name = row.querySelector('h3').dataset.sourceName || row.querySelector('h3').textContent.trim();
    const isBurger = row.closest('details') === menu.querySelector('details');
    const removalsByItem = {
      'Classic Cheese': ['Käsesauce','Tomate','Salat','Essiggurken','Geschmorte Zwiebeln','Area 51'],
      'Chili Cheese': ['Milde Chilischoten','Geschmorte Zwiebeln','Salat','Tomate','Käsesoße scharf','Area 51'],
      'Bacon BBQ': ['Bacon','Käsesauce','Tomate','Salat','Essiggurken','Geschmorte Zwiebeln','Roswell BBQ'],
      'Galactic Potato': ['Crunchy Kartoffeln','Käsesauce','Bacon','Salat','Essiggurken','Planet Mac'],
      'Con Carne': ['Chili con Carne','Essiggurken','Tomate','Röstzwiebeln','Käsesauce','Area 51'],
      'Planet Mac Burger': ['Käsesauce','Tomate','Salat','Essiggurken','Geschmorte Zwiebeln','Planet Mac'],
      'Bacon & Egg': ['Bacon','Käsesauce','Tomate','Essiggurken','Spiegelei','Roswell BBQ'],
      'Chili con Carne Pommes': ['Chili con Carne','Käsesauce','Geschmorte Zwiebeln'],
      'Smashpommes': ['Hackfleisch','Geschmorte Zwiebeln','Käsesauce'],
    };
    const burgerExtrasByItem = {
      'Classic Cheese': [['Jalapeños',100],['Extra Bacon',150],['Spiegelei',150],['Geschmorte Zwiebeln gegen Röstzwiebeln tauschen',0]],
      'Chili Cheese': [['Jalapeños',100],['Extra Bacon',150],['Spiegelei',150],['Geschmorte Zwiebeln gegen Röstzwiebeln tauschen',0]],
      'Bacon BBQ': [['Jalapeños',100],['Extra Bacon',150],['Spiegelei',150],['Geschmorte Zwiebeln gegen Röstzwiebeln tauschen',0]],
      'Galactic Potato': [['Jalapeños',100],['Extra Bacon',150],['Geschmorte Zwiebeln',100],['Spiegelei',150]],
      'Con Carne': [['Jalapeños',100],['Extra Bacon',150],['Geschmorte Zwiebeln',100],['Spiegelei',150]],
      'Planet Mac Burger': [['Jalapeños',100],['Extra Bacon',150],['Spiegelei',150],['Geschmorte Zwiebeln gegen Röstzwiebeln tauschen',0]],
      'Bacon & Egg': [['Jalapeños',100],['Extra Bacon',150],['Geschmorte Zwiebeln',100]]
    };
    const foodExtrasByItem = {
      'Schoko-Donut': [['Geröstete Haselnüsse',30]],
      'Pommes': [['Jalapeños',150],['Extra Bacon',150],['Geschmorte Zwiebeln',150],['Röstzwiebeln',150],['Spiegelei',150],['Käsesauce',150],['Käsesoße scharf',150]],
      'Süßkartoffelpommes': [['Jalapeños',150],['Extra Bacon',150],['Geschmorte Zwiebeln',150],['Röstzwiebeln',150],['Spiegelei',150],['Käsesauce',150],['Käsesoße scharf',150]],
      'Chili con Carne Pommes': [['Jalapeños',150],['Extra Bacon',150],['Röstzwiebeln',150],['Spiegelei',150],['Käsesauce',150],['Käsesoße scharf',150]],
      'Smashpommes': [['Jalapeños',150],['Extra Bacon',150],['Röstzwiebeln',150],['Spiegelei',150],['Käsesauce',150],['Käsesoße scharf',150]],
      'Currywurst': [['Zweite Currywurst',390],['Pommes normal',300],['Pommes groß',500],['Mayonnaise',100],['Ketchup',100]],
      'Chili Cheese Nuggetz': [['Käsesauce',150],['Käsesoße scharf',150]]
    };
    const isLoadedFries = !!row.closest('[data-loaded-fries]');
    // The burger's sauces are changed through dropdowns, avoiding conflicting "Ohne" checkboxes.
    const removableSauces = ['Area 51', 'Roswell BBQ', 'Planet Mac', 'Käsesauce', 'Käsesoße scharf'];
    const removalChoices = isLoadedFries ? [] : (removalsByItem[name] || []).filter(ingredient =>
      !isBurger || !removableSauces.includes(ingredient));
    const burgerExtraChoices = burgerExtrasByItem[name] || [];
    const foodExtraChoices = isLoadedFries ? [] : (foodExtrasByItem[name] || []);
    const form = document.createElement('form');
    form.addEventListener('submit', event => event.preventDefault());
    addText(form, 'h2', name, 'order-title').id = 'choice-title';
    const text = row.querySelector('strong').textContent.trim();
    let cents = price(text);
    if (!Number.isInteger(cents)) return;
    let label = name;
    const details = [];
    const variantChoices = {
      'Pommes': ['Klein – 3,50 €', 'Groß – 5,50 €'],
      'Süßkartoffelpommes': ['Klein – 5,50 €', 'Groß – 10,00 €'],
      'Cola, Cola Zero, Fanta, Fanta Exotic, Sprite': ['Cola', 'Cola Zero', 'Fanta', 'Fanta Exotic', 'Sprite'],
      'Wasser mit / ohne': ['Wasser mit Kohlensäure', 'Wasser ohne Kohlensäure']
    };
    const variant = variantChoices[name] ? selectField(form, 'Auswahl', variantChoices[name]) : null;
    let menuToggle, menuFries, sauce, drink, veggie, patty, burgerSauce, burgerCheese;
    const burgerExtras = [];
    const friesExtras = [];
    const removals = [];
    if (isBurger) {
      // Offer a clear choice between the single burger and the meal upgrade.
      const choiceGroup = document.createElement('fieldset');
      choiceGroup.className = 'order-menu-group';
      form.append(choiceGroup);
      addText(choiceGroup, 'legend', 'Burger oder Menü?', 'order-menu-legend');
      const menuChoices = addText(choiceGroup, 'div', '', 'order-menu-choices');

      const onlyBurgerLabel = addText(menuChoices, 'label', '', 'order-menu-choice');
      const onlyBurger = document.createElement('input');
      onlyBurger.type = 'radio';
      onlyBurger.name = 'burger-menu-choice';
      onlyBurger.value = 'burger';
      onlyBurger.checked = true;
      onlyBurgerLabel.append(onlyBurger);
      const onlyBurgerInfo = addText(onlyBurgerLabel, 'span', '', 'order-menu-choice-info');
      addText(onlyBurgerInfo, 'span', 'Nur Burger', 'order-menu-choice-name');
      addText(onlyBurgerInfo, 'small', 'Ohne Beilagen und Getränk', 'order-menu-choice-description');
      addText(onlyBurgerLabel, 'strong', money(cents), 'order-menu-choice-price');

      const menuLabel = addText(menuChoices, 'label', '', 'order-menu-choice');
      menuToggle = document.createElement('input');
      menuToggle.type = 'radio';
      menuToggle.name = 'burger-menu-choice';
      menuToggle.value = 'menu';
      menuLabel.append(menuToggle);
      const menuInfo = addText(menuLabel, 'span', '', 'order-menu-choice-info');
      addText(menuInfo, 'span', 'Als Menü', 'order-menu-choice-name');
      addText(menuInfo, 'small', 'Pommes + Soße + Getränk · inkl. 0,25 € Pfand', 'order-menu-choice-description');
      addText(menuLabel, 'strong', money(cents + 625), 'order-menu-choice-price');

      const menuOptions = addText(form, 'div', '', 'order-menu-options');
      menuOptions.hidden = true;
      menuFries = selectField(menuOptions, 'Pommes im Menü', ['Pommes', 'Süßkartoffelpommes (+ 2,00 €)']);
      sauce = selectField(menuOptions, 'Sauce im Menü', sauces);
      drink = selectField(menuOptions, 'Getränk im Menü', drinks);
      const syncMenuOptions = () => { menuOptions.hidden = !menuToggle.checked; };
      onlyBurger.addEventListener('change', syncMenuOptions);
      menuToggle.addEventListener('change', syncMenuOptions);
      // Burger sauce choices stay visible whether ordering a burger alone or as a menu.
      // Sauce for the menu fries is an independent selection.
      burgerSauce = selectField(form, 'Burgersoße auf dem Burger (kostenlos tauschen)', burgerSauces);
      burgerSauce.value = standardBurgerSauce[name] || burgerSauces[0];
      burgerCheese = selectField(form, 'Käsesoße auf dem Burger (kostenlos tauschen)', ['Käsesoße', 'Käsesoße scharf', 'Keine Käsesoße']);
      burgerCheese.value = name === 'Chili Cheese' ? 'Käsesoße scharf' : 'Käsesoße';
      const veggieLabel = addText(form, 'label', '', 'order-check');
      veggie = document.createElement('input');
      veggie.type = 'checkbox';
      veggieLabel.append(veggie, document.createTextNode(' Veggie-Patty statt Rind (+ 1,00 € je Patty)'));
      patty = selectField(form, 'Extra Patty', ['Keins', ...Array.from({length: 5}, (_, index) => {
        const count = index + 1;
        return count + ' extra (+ ' + money(count * 300) + ')';
      })]);
      veggie.addEventListener('change', () => {
        for (let count = 1; count <= 5; count++) {
          patty.options[count].textContent = veggie.checked
            ? count + ' extra Veggie-' + (count === 1 ? 'Patty' : 'Patties') + ' (+ ' + money(count * 400) + ')'
            : count + ' extra (+ ' + money(count * 300) + ')';
        }
      });
      if (removalChoices.length) {
        const removeBox = addText(form, 'div', 'Weglassen', 'order-field');
        for (const ingredient of removalChoices) {
          const removeLabel = addText(removeBox, 'label', '', 'order-check');
          const removeInput = document.createElement('input');
          removeInput.type = 'checkbox';
          removeLabel.append(removeInput, document.createTextNode(' Ohne ' + ingredient));
          removals.push({name: ingredient, input: removeInput});
        }
      }
      if (burgerExtraChoices.length) {
        const extrasBox = addText(form, 'div', 'Extras für deinen Burger', 'order-field');
        for (const [extraName, extraPrice] of burgerExtraChoices) {
          const extraLabel = addText(extrasBox, 'label', '', 'order-check');
          const extraInput = document.createElement('input');
          extraInput.type = 'checkbox';
          extraLabel.append(extraInput, document.createTextNode(' ' + extraName + ' (+ ' + money(extraPrice) + ')'));
          burgerExtras.push({name: extraName, price: extraPrice, input: extraInput});
        }
      }
    }
    if (!isBurger && removalChoices.length) {
      const removeBox = addText(form, 'div', 'Weglassen', 'order-field');
      for (const ingredient of removalChoices) {
        const removeLabel = addText(removeBox, 'label', '', 'order-check');
        const removeInput = document.createElement('input');
        removeInput.type = 'checkbox';
        removeLabel.append(removeInput, document.createTextNode(' Ohne ' + ingredient));
        removals.push({name: ingredient, input: removeInput});
      }
    }
    if (foodExtraChoices.length) {
      const extrasBox = addText(form, 'div', name.includes('Pommes') ? 'Extras für deine Pommes' : 'Passende Extras', 'order-field');
      for (const [extraName, extraPrice] of foodExtraChoices) {
        const extraLabel = addText(extrasBox, 'label', '', 'order-check');
        const extraInput = document.createElement('input');
        extraInput.type = 'checkbox';
        extraLabel.append(extraInput, document.createTextNode(' ' + extraName + ' (+ ' + money(extraPrice) + ')'));
        friesExtras.push({name: extraName, price: extraPrice, input: extraInput});
      }
    }
    const ingredientKey = value => String(value)
      .replace(/^Extra /, '')
      .replace(/^Geschmorte Zwiebeln gegen Röstzwiebeln tauschen$/, 'Geschmorte Zwiebeln')
      .toLowerCase();
    const allExtras = [...burgerExtras, ...friesExtras];
    if (name === 'Currywurst') {
      const regularFries = friesExtras.find(extra => extra.name === 'Pommes normal');
      const largeFries = friesExtras.find(extra => extra.name === 'Pommes groß');
      if (regularFries && largeFries) {
        regularFries.input.addEventListener('change', () => { if (regularFries.input.checked) largeFries.input.checked = false; });
        largeFries.input.addEventListener('change', () => { if (largeFries.input.checked) regularFries.input.checked = false; });
      }
    }
    for (const removal of removals) {
      const conflicts = allExtras.filter(extra => ingredientKey(extra.name) === ingredientKey(removal.name));
      removal.input.addEventListener('change', () => {
        if (removal.input.checked) conflicts.forEach(extra => { extra.input.checked = false; });
      });
      conflicts.forEach(extra => extra.input.addEventListener('change', () => {
        if (extra.input.checked) removal.input.checked = false;
      }));
    }
    const noteLabel = addText(form, 'label', 'Wünsche für diesen Artikel (optional)', 'order-field');
    const note = document.createElement('input');
    note.type = 'text';
    note.maxLength = 120;
    note.placeholder = 'z. B. ohne Zwiebeln';
    noteLabel.append(note);
    const add = addText(form, 'button', 'Zum Warenkorb hinzufügen', 'order-submit');
    add.type = 'submit';
    form.addEventListener('submit', () => {
      if (variant) {
        label = name === 'Cola, Cola Zero, Fanta, Fanta Exotic, Sprite' || name === 'Wasser mit / ohne'
          ? variant.value
          : name + ' (' + variant.value.split(' – ')[0] + ')';
        if (name === 'Pommes' && variant.selectedIndex === 1) cents = 550;
        if (name === 'Süßkartoffelpommes' && variant.selectedIndex === 1) cents = 1000;
      }
      if (menuToggle?.checked) {
        cents += 600;
        const menuFriesName = menuFries?.selectedIndex === 1 ? 'Süßkartoffelpommes' : 'Pommes';
        if (menuFries?.selectedIndex === 1) cents += 200;
        details.push('Menü mit ' + menuFriesName + ', ' + sauce.value + ', ' + drink.value);
      }
      if (burgerSauce && burgerSauce.value !== (standardBurgerSauce[name] || burgerSauces[0])) {
        details.push('Burgersoße: ' + (burgerSauce.value === 'Keine Burgersoße' ? 'keine' : burgerSauce.value)
          + ' statt ' + (standardBurgerSauce[name] || burgerSauces[0]));
      }
      if (burgerCheese) {
        const originalCheese = name === 'Chili Cheese' ? 'Käsesoße scharf' : 'Käsesoße';
        if (burgerCheese.value !== originalCheese) {
          details.push('Käsesoße: ' + (burgerCheese.value === 'Keine Käsesoße' ? 'keine' : burgerCheese.value));
        }
      }
      if (veggie?.checked) { cents += (1 + patty.selectedIndex) * 100; details.push('Veggie-Patty'); }
      if (patty && patty.selectedIndex) { cents += patty.selectedIndex * 300; details.push(patty.selectedIndex + (veggie?.checked ? (patty.selectedIndex === 1 ? ' extra Veggie-Patty' : ' extra Veggie-Patties') : ' extra Patty')); }
      for (const removal of removals) {
        if (removal.input.checked) details.push('Ohne ' + removal.name);
      }
      for (const extra of burgerExtras) {
        if (extra.input.checked) { cents += extra.price; details.push(extra.name); }
      }
      for (const extra of friesExtras) {
        if (extra.input.checked) { cents += extra.price; details.push(extra.name); }
      }
      if (note.value.trim()) details.push(note.value.trim());
      const hasCan = !!menuToggle?.checked || name === 'Cola, Cola Zero, Fanta, Fanta Exotic, Sprite' || name === 'Wasser mit / ohne';
      if (hasCan) { cents += 25; details.push('inkl. 0,25 € Pfand'); }
      const detail = details.join(' · ');
      const match = items.find(item => item.name === label && item.detail === detail && item.price === cents);
      if (match) match.quantity += 1;
      else items.push({name:label, detail, price:cents, quantity:1, depositIncluded:hasCan});
      persist();
      chooser.close();
      bar.querySelector('button').focus();
    });
    chooser.append(form);
    chooser.showModal();
  }

  menu.querySelectorAll('.menu-item').forEach(row => {
    const heading = row.querySelector('h3');
    const priceNode = row.querySelector('strong');
    if (!heading || !priceNode || !Number.isInteger(price(priceNode.textContent))) return;
    const isBurgerCard = row.closest('details') === menu.querySelector('details');
    const button = addText(row, 'button', isBurgerCard ? 'Burger oder Menü auswählen →' : '+ Hinzufügen', 'order-add');
    button.type = 'button';
    button.setAttribute('aria-label', isBurgerCard
      ? heading.textContent.trim() + ': ' + tr('Burger oder Menü auswählen')
      : heading.textContent.trim() + ' zum Warenkorb hinzufügen');
    button.addEventListener('click', () => openChooser(row));
  });

  const pickupChoices = ['So schnell wie möglich', 'In 20 Minuten', 'In 30 Minuten', 'In 45 Minuten',
    'In 60 Minuten', 'Anderen Zeitpunkt angeben'];
  const customPickupOption = 'Anderen Zeitpunkt angeben';
  let pickupChoice = pickupChoices[0];
  let pickupCustom = '';
  const pickupText = () => pickupChoice === customPickupOption ? pickupCustom.trim() :
    pickupChoice.startsWith('In ') ? pickupChoice + ' (ab Versand der Anfrage)' : pickupChoice;
  const summary = () => items.map(item => item.quantity + '× ' + tr(item.name) +
    (item.detail ? ' (' + localDetail(item.detail) + ')' : '') + ' – ' + money(item.price * item.quantity)).join('\n') +
    '\nGewünschte Abholzeit: ' + pickupText();

  function openCart() {
    dialog.replaceChildren();
    closeButton(dialog);
    addText(dialog, 'h2', 'Dein Warenkorb', 'order-title').id = 'order-title';
    if (!items.length) {
      addText(dialog, 'p', 'Wähle etwas aus der Speisekarte aus.');
      dialog.showModal();
      return;
    }
    const list = addText(dialog, 'ul', '', 'order-list');
    items.forEach((item, index) => {
      const li = addText(list, 'li', '', 'order-line');
      const copy = addText(li, 'div', '', 'order-line-copy');
      addText(copy, 'strong', item.name);
      if (item.detail) addText(copy, 'small', localDetail(item.detail));
      addText(copy, 'span', money(item.price * item.quantity));
      const controls = addText(li, 'div', '', 'order-quantity');
      for (const [symbol, change, action] of [['−', -1, 'weniger'], ['+', 1, 'mehr']]) {
        const button = addText(controls, 'button', symbol);
        button.type = 'button';
        button.setAttribute('aria-label', item.name + ': ' + action);
        button.addEventListener('click', () => {
          item.quantity += change;
          if (item.quantity < 1) items.splice(index, 1);
          persist();
          openCart();
        });
      }
      addText(controls, 'span', String(item.quantity)).setAttribute('aria-label', 'Anzahl');
    });
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    addText(dialog, 'p', 'Zwischensumme: ' + money(total), 'order-total');
    const pickupSelect = selectField(dialog, 'Wann soll dein Essen fertig sein?', pickupChoices);
    pickupSelect.value = pickupChoice;
    const customPickupLabel = addText(dialog, 'label', 'Andere gewünschte Abholzeit', 'order-field');
    const customPickupInput = document.createElement('input');
    customPickupInput.type = 'text';
    customPickupInput.maxLength = 60;
    customPickupInput.placeholder = 'z. B. um 19:30 Uhr oder in 90 Minuten';
    customPickupInput.value = pickupCustom;
    customPickupInput.required = pickupChoice === customPickupOption;
    customPickupLabel.append(customPickupInput);
    // The existing .order-field has display:block, so hide this label explicitly.
    customPickupLabel.style.display = pickupChoice === customPickupOption ? '' : 'none';
    addText(dialog, 'p', 'Die gewünschte Abholzeit ist erst nach unserer Bestätigung verbindlich.', 'order-small');
    addText(dialog, 'p', 'Softgetränke sind in Dosen. 0,25 € Pfand je Getränk sind in der Zwischensumme enthalten. Preis und Verfügbarkeit bitte beim Anruf bestätigen lassen.', 'order-small');
    addText(dialog, 'p', 'Wichtig: Eine WhatsApp-Nachricht ist noch keine angenommene Bestellung. Deine Bestellung gilt erst, wenn wir sie ausdrücklich bestätigen. Falls du keine Antwort bekommst, ruf bitte an.', 'order-warning');
    const actions = addText(dialog, 'div', '', 'order-actions');
    const whatsapp = addText(actions, 'a', 'Per WhatsApp anfragen ↗', 'order-whatsapp');
    const updateWhatsappLink = () => {
      whatsapp.href = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(
        tr('Hallo Planet Smashburger, ich möchte Folgendes zur Abholung anfragen:') + '\n\n' +
        summary() + '\n' + tr('Zwischensumme:') + ' ' + money(total) + ' ' + tr('(inkl. 0,25 € Pfand je Getränk)') + '\n\n' +
        tr('Bitte bestätigt mir Bestellung, Endpreis und Abholzeit. Mir ist klar, dass die Anfrage ohne eure Antwort noch keine angenommene Bestellung ist.')
      );
    };
    const checkPickupTime = () => {
      if (pickupChoice === customPickupOption && !pickupCustom.trim()) {
        customPickupInput.setCustomValidity('Bitte gib deine gewünschte Abholzeit ein.');
        customPickupInput.reportValidity();
        customPickupInput.focus();
        return false;
      }
      return true;
    };
    pickupSelect.addEventListener('change', () => {
      pickupChoice = pickupSelect.value;
      customPickupLabel.style.display = pickupChoice === customPickupOption ? '' : 'none';
      customPickupInput.required = pickupChoice === customPickupOption;
      customPickupInput.setCustomValidity('');
      updateWhatsappLink();
    });
    customPickupInput.addEventListener('input', () => {
      pickupCustom = customPickupInput.value;
      customPickupInput.setCustomValidity('');
      updateWhatsappLink();
    });
    updateWhatsappLink();
    whatsapp.addEventListener('click', event => {
      if (!checkPickupTime()) event.preventDefault();
    });
    whatsapp.target = '_blank';
    whatsapp.rel = 'noopener noreferrer';
    const call = addText(actions, 'a', 'Jetzt anrufen ↗', 'order-call');
    call.href = 'tel:+' + phone;
    const copy = addText(actions, 'button', 'Liste kopieren', 'order-copy');
    copy.type = 'button';
    copy.addEventListener('click', async () => {
      if (!checkPickupTime()) return;
      try {
        await navigator.clipboard.writeText(summary());
        copy.textContent = 'Liste kopiert ✓';
      } catch (_) { copy.textContent = 'Kopieren nicht möglich'; }
    });
    addText(dialog, 'p', 'Beim Anrufen öffnet dein Handy die Telefon-App. Die Liste bleibt hier erhalten.', 'order-small');
    if (!dialog.open) dialog.showModal();
  }

  function render() {
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    bar.hidden = count === 0;
    bar.querySelector('[data-order-count]').textContent = '(' + count + ')';
    bar.querySelector('[data-order-sum]').textContent = money(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  }
  bar.querySelector('button').addEventListener('click', openCart);
  render();
})();
