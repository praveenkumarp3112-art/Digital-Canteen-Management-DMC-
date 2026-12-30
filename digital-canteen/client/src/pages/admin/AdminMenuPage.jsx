import { useCallback, useEffect, useState } from 'react';
import { Edit2, FolderPlus, PackagePlus, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { StockBadge } from '../../components/common/Badge.jsx';
import { VegBadge } from '../../components/common/VegBadge.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { formatCurrency } from '../../utils/format.js';

const EMPTY_ITEM_FORM = {
  categoryId: '',
  name: '',
  description: '',
  price: '',
  stockQty: '20',
  lowStockThreshold: '5',
  prepTimeMins: '10',
  isVeg: true,
  isAvailable: true,
};

export function AdminMenuPage() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [filterCat, setFilterCat] = useState('all');
  const [filterStock, setFilterStock] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState(EMPTY_ITEM_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catError, setCatError] = useState('');

  const [restockItem, setRestockItem] = useState(null);
  const [restockQty, setRestockQty] = useState('10');
  const [restockMode, setRestockMode] = useState('add');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, menuRes] = await Promise.all([
        api.get('/admin/categories'),
        api.get('/admin/menu', {
          params: {
            category: filterCat !== 'all' ? filterCat : undefined,
            stockStatus: filterStock !== 'all' ? filterStock : undefined,
            search: search.trim() || undefined,
          },
        }),
      ]);
      setCategories(catRes.categories || []);
      setItems(menuRes.items || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load menu data.');
    } finally {
      setLoading(false);
    }
  }, [filterCat, filterStock, search, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingItem(null);
    setItemForm({
      ...EMPTY_ITEM_FORM,
      categoryId: categories[0]?.id ? String(categories[0].id) : '',
    });
    setFormError('');
    setItemModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setItemForm({
      categoryId: String(item.categoryId),
      name: item.name,
      description: item.description || '',
      price: String(item.price),
      stockQty: String(item.stockQty),
      lowStockThreshold: String(item.lowStockThreshold),
      prepTimeMins: String(item.prepTimeMins),
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
    });
    setFormError('');
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        categoryId: Number(itemForm.categoryId),
        name: itemForm.name.trim(),
        description: itemForm.description.trim(),
        price: Number(itemForm.price),
        stockQty: Number(itemForm.stockQty),
        lowStockThreshold: Number(itemForm.lowStockThreshold),
        prepTimeMins: Number(itemForm.prepTimeMins),
        isVeg: itemForm.isVeg,
        isAvailable: itemForm.isAvailable,
      };
      if (editingItem) {
        await api.patch(`/admin/menu/${editingItem.id}`, payload);
        toast.success(`Updated "${payload.name}".`);
      } else {
        await api.post('/admin/menu', payload);
        toast.success(`Added "${payload.name}" to the menu.`);
      }
      setItemModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Could not save menu item.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailable = async (item) => {
    try {
      await api.patch(`/admin/menu/${item.id}`, { isAvailable: !item.isAvailable });
      toast.success(
        `${item.name} is now ${!item.isAvailable ? 'available' : 'hidden from students'}.`
      );
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to update availability.');
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}"? Items with past orders cannot be deleted.`)) {
      return;
    }
    try {
      await api.delete(`/admin/menu/${item.id}`);
      toast.success(`Deleted "${item.name}".`);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not delete item.');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setCatError('');
    try {
      await api.post('/admin/categories', {
        name: catName.trim(),
        sortOrder: categories.length + 1,
      });
      toast.success(`Category "${catName.trim()}" created.`);
      setCatName('');
      setCatModalOpen(false);
      await loadData();
    } catch (err) {
      setCatError(err.message || 'Could not create category.');
    }
  };

  const handleSaveRestock = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch(`/admin/menu/${restockItem.id}/stock`, {
        stockQty: Number(restockQty),
        mode: restockMode,
      });
      toast.success(res.message);
      setRestockItem(null);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Stock update failed.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Menu &amp; Stock Manager</h1>
          <p className="text-sm text-slate-500">
            Update prices (₹), availability, and stock quantities.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCatError('');
              setCatModalOpen(true);
            }}
            className="btn-secondary"
          >
            <FolderPlus className="h-4 w-4" />
            New Category
          </button>
          <button type="button" onClick={openCreateModal} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Menu Item
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-5 grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu item..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="input-field"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={filterStock}
          onChange={(e) => setFilterStock(e.target.value)}
          className="input-field"
        >
          <option value="all">All Stock Levels</option>
          <option value="low">Low Stock Only</option>
          <option value="out">Out of Stock Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Loading menu items...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No menu items match your filters.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <VegBadge isVeg={item.isVeg} />
                        <div>
                          <p className="font-bold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-400">~{item.prepTimeMins} min prep</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.categoryName}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatCurrency(item.price)}
                    </td>
                    <td className="px-4 py-3">
                      <StockBadge
                        stockQty={item.stockQty}
                        lowStockThreshold={item.lowStockThreshold}
                        isAvailable={true}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleAvailable(item)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          item.isAvailable
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-stone-200 text-slate-600 hover:bg-stone-300'
                        }`}
                      >
                        {item.isAvailable ? 'Available' : 'Hidden'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRestockItem(item);
                            setRestockQty('10');
                            setRestockMode('add');
                          }}
                          className="rounded-lg border border-stone-200 p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                          title="Restock"
                        >
                          <PackagePlus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="rounded-lg border border-stone-200 p-1.5 text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="rounded-lg border border-stone-200 p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? `Edit "${editingItem.name}"` : 'Add Menu Item'}
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Item Name *</label>
              <input
                value={itemForm.name}
                onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Category *</label>
              <select
                value={itemForm.categoryId}
                onChange={(e) => setItemForm((p) => ({ ...p, categoryId: e.target.value }))}
                className="input-field"
                required
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={itemForm.price}
                onChange={(e) => setItemForm((p) => ({ ...p, price: e.target.value }))}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Stock Qty *</label>
              <input
                type="number"
                min="0"
                value={itemForm.stockQty}
                onChange={(e) => setItemForm((p) => ({ ...p, stockQty: e.target.value }))}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Low-Stock Alert Threshold
              </label>
              <input
                type="number"
                min="0"
                value={itemForm.lowStockThreshold}
                onChange={(e) => setItemForm((p) => ({ ...p, lowStockThreshold: e.target.value }))}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Prep Time (mins)
              </label>
              <input
                type="number"
                min="1"
                max="120"
                value={itemForm.prepTimeMins}
                onChange={(e) => setItemForm((p) => ({ ...p, prepTimeMins: e.target.value }))}
                className="input-field"
              />
            </div>

            <div className="flex items-end gap-4 pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={itemForm.isVeg}
                  onChange={(e) => setItemForm((p) => ({ ...p, isVeg: e.target.checked }))}
                  className="h-4 w-4 accent-emerald-600"
                />
                Veg
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={itemForm.isAvailable}
                  onChange={(e) => setItemForm((p) => ({ ...p, isAvailable: e.target.checked }))}
                  className="h-4 w-4 accent-orange-600"
                />
                Available
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
              <textarea
                rows={2}
                value={itemForm.description}
                onChange={(e) => setItemForm((p) => ({ ...p, description: e.target.value }))}
                className="input-field resize-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
            <button type="button" onClick={() => setItemModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Category Modal */}
      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="Create Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          {catError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {catError}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Category Name *</label>
            <input
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g., Combos & Specials"
              className="input-field"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCatModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Restock Modal */}
      <Modal
        open={Boolean(restockItem)}
        onClose={() => setRestockItem(null)}
        title={restockItem ? `Update Stock — ${restockItem.name}` : ''}
        subtitle={restockItem ? `Current stock: ${restockItem.stockQty}` : ''}
      >
        <form onSubmit={handleSaveRestock} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRestockMode('add')}
              className={`rounded-xl border py-2 text-sm font-semibold ${
                restockMode === 'add'
                  ? 'border-orange-600 bg-orange-50 text-orange-800'
                  : 'border-stone-200 text-slate-600'
              }`}
            >
              Add Quantity
            </button>
            <button
              type="button"
              onClick={() => setRestockMode('set')}
              className={`rounded-xl border py-2 text-sm font-semibold ${
                restockMode === 'set'
                  ? 'border-orange-600 bg-orange-50 text-orange-800'
                  : 'border-stone-200 text-slate-600'
              }`}
            >
              Set Exact Stock
            </button>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Quantity</label>
            <input
              type="number"
              min="0"
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRestockItem(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Update Stock
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
