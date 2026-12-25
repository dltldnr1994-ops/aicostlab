/* AICostLab — free AI limits picker (chips filter the recommendation cards). */
(function () {
  'use strict';
  var chips = document.querySelectorAll('#chips .chip');
  var cards = document.querySelectorAll('#rec .rec-card');
  var empty = document.getElementById('rec-empty');
  if (!chips.length || !cards.length) return;

  function apply(filter) {
    var shown = 0;
    Array.prototype.forEach.call(cards, function (card) {
      var tags = (card.getAttribute('data-tags') || '').split(/\s+/);
      var on = filter === 'all' || tags.indexOf(filter) !== -1;
      card.classList.toggle('hidden', !on);
      if (on) shown++;
    });
    if (empty) empty.style.display = shown ? 'none' : 'block';
  }

  Array.prototype.forEach.call(chips, function (chip) {
    chip.addEventListener('click', function () {
      Array.prototype.forEach.call(chips, function (c) { c.setAttribute('aria-pressed', 'false'); });
      chip.setAttribute('aria-pressed', 'true');
      apply(chip.getAttribute('data-filter'));
    });
  });

  apply('all');
})();
