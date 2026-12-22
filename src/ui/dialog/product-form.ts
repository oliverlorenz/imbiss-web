/** Formular und Liste für eigene Produkte. */
import { type CustomProduct, toProduct, canAddProduct } from '../../product/product';
import { escapeHtml } from '../html';
import { saveProducts } from '../../product/product.storage';
import { FIRST_GROUP } from '../../group/group';
import { catalog, coin, t } from '../context';
import { queryOrFail } from '../dom';
import { groupLabel, groupName } from './group-names';

const productForm = queryOrFail<HTMLFormElement>('#product-form');
const productList = queryOrFail<HTMLUListElement>('#product-list');
const productError = queryOrFail('#product-error');
const groupSelect = productForm.elements.namedItem('group') as HTMLSelectElement;

export function clearProductError(): void {
  productError.textContent = '';
}

export function renderProducts(): void {
  const texts = t();
  productList.innerHTML = catalog.products
    .map(
      (p, i) => `
    <li><span>${escapeHtml(p.icon)} ${escapeHtml(p.name)}
        <small>${escapeHtml(groupLabel(p.group))} · ${p.basePrice} ${coin()}</small></span>
      <button type="button" class="ghost" data-remove="${i}"
        aria-label="${texts.removeProduct(escapeHtml(p.name))}">✕</button></li>`,
    )
    .join('');
  const selected = groupSelect.value;
  groupSelect.replaceChildren(...catalog.groups.map((g) => new Option(groupName(g), g.id)));
  groupSelect.value = catalog.groups.some((g) => g.id === selected) ? selected : FIRST_GROUP;
}

function updateProducts(next: CustomProduct[]): void {
  catalog.products = next;
  saveProducts(next);
  productError.textContent = '';
  renderProducts();
}

function submitProduct(): void {
  if (!canAddProduct(catalog.products)) {
    productError.textContent = t().tooManyProducts;
    return;
  }
  const product = toProduct(Object.fromEntries(new FormData(productForm)), catalog.groups);
  if (!product) {
    productError.textContent = t().invalidProduct;
    return;
  }
  updateProducts([...catalog.products, product]);
  productForm.reset();
}

export function initProductForm(): void {
  productForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitProduct();
  });
  productList.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-remove]');
    if (!button) return;
    updateProducts(catalog.products.filter((_, i) => i !== Number(button.dataset.remove)));
  });
}
