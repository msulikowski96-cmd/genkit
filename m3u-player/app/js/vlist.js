/*
 * Virtual list for the TV remote: only the visible rows exist in the DOM, so a
 * playlist with thousands of channels stays fast on old webOS TVs.
 *
 *   var list = new VList(element, { rowHeight: 84, render: function (rowEl, item, index) {} });
 *   list.setItems(items, selectedIndex);
 *   list.move(+1) / list.move(-list.pageSize()) / list.select(i)
 *
 * The list keeps one "selected" row. The `active` CSS class marks the list the
 * remote is currently driving. ES5 only.
 */
function VList(el, opts) {
  this.el = el;
  this.rowHeight = opts.rowHeight;
  this.render = opts.render;
  this.onSelect = opts.onSelect || null; // (item, index) after the selection changes
  this.onActivate = opts.onActivate || null; // (item, index) on click
  this.items = [];
  this.selected = 0;
  this.top = 0;
  this.rows = [];

  this.viewport = document.createElement('div');
  this.viewport.className = 'vlist-viewport';
  el.appendChild(this.viewport);

  this.empty = document.createElement('div');
  this.empty.className = 'vlist-empty hidden';
  el.appendChild(this.empty);

  var self = this;
  // Magic Remote wheel scrolls the selection.
  el.addEventListener('mousewheel', function (e) {
    e.preventDefault();
    self.move(e.wheelDelta < 0 ? 3 : -3);
  });
  el.addEventListener('wheel', function (e) {
    e.preventDefault();
    self.move(e.deltaY > 0 ? 3 : -3);
  });
}

VList.prototype.visibleCount = function () {
  return Math.max(1, Math.floor(this.el.clientHeight / this.rowHeight));
};

VList.prototype.pageSize = function () {
  return Math.max(1, this.visibleCount() - 1);
};

VList.prototype.ensureRows = function () {
  var needed = this.visibleCount();
  var self = this;
  while (this.rows.length < needed) {
    (function (row) {
      row.className = 'vlist-row';
      row.style.height = self.rowHeight + 'px';
      row.addEventListener('mouseover', function () {
        var i = row._index;
        if (i !== undefined && i !== self.selected) self.select(i, true);
      });
      row.addEventListener('click', function () {
        var i = row._index;
        if (i === undefined) return;
        self.select(i, true);
        if (self.onActivate) self.onActivate(self.items[i], i);
      });
      self.viewport.appendChild(row);
      self.rows.push(row);
    })(document.createElement('div'));
  }
};

VList.prototype.setItems = function (items, selected, emptyText) {
  this.items = items || [];
  this.selected = Math.max(0, Math.min(selected || 0, this.items.length - 1));
  this.top = 0;
  this.empty.textContent = emptyText || '';
  this.empty.className = 'vlist-empty' + (!this.items.length && emptyText ? '' : ' hidden');
  this.scrollIntoView();
  this.draw();
};

VList.prototype.scrollIntoView = function () {
  var visible = this.visibleCount();
  if (this.selected < this.top) this.top = this.selected;
  if (this.selected >= this.top + visible) this.top = this.selected - visible + 1;
  var maxTop = Math.max(0, this.items.length - visible);
  if (this.top > maxTop) this.top = maxTop;
  if (this.top < 0) this.top = 0;
};

VList.prototype.draw = function () {
  this.ensureRows();
  for (var r = 0; r < this.rows.length; r++) {
    var row = this.rows[r];
    var index = this.top + r;
    if (index < this.items.length) {
      row._index = index;
      row.style.display = '';
      row.className = 'vlist-row' + (index === this.selected ? ' selected' : '');
      this.render(row, this.items[index], index);
    } else {
      row._index = undefined;
      row.style.display = 'none';
    }
  }
};

// Redraw rows without moving (e.g. after a favourite or "now playing" change).
VList.prototype.refresh = function () {
  this.draw();
};

VList.prototype.select = function (index, fromPointer) {
  if (!this.items.length) return;
  index = Math.max(0, Math.min(index, this.items.length - 1));
  var changed = index !== this.selected;
  this.selected = index;
  // The pointer only hovers rows that are already visible, so do not scroll for it.
  if (!fromPointer) this.scrollIntoView();
  this.draw();
  if (changed && this.onSelect) this.onSelect(this.items[index], index);
};

VList.prototype.move = function (delta) {
  this.select(this.selected + delta);
};

VList.prototype.current = function () {
  return this.items[this.selected];
};

VList.prototype.setActive = function (active) {
  if (active) this.el.classList.add('active');
  else this.el.classList.remove('active');
};
