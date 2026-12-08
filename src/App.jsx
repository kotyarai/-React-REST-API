import React, { useEffect, useMemo, useState } from 'react';
import { api } from './services/api.js';
import { loadUser, saveUser } from './services/storage.js';

const COMPANY = 'ООО «СтепМаркет»';
const money = (value) => `${Number(value || 0).toLocaleString('ru-RU')} ₽`;
const roleName = (role) => ({ client: 'Клиент', manager: 'Менеджер', admin: 'Администратор' }[role] || role || '');
const errorText = (error) => {
  if (error.status === 0) return 'Сервер недоступен. Проверьте подключение и попробуйте ещё раз.';
  if (error.status === 401) return 'Требуется авторизация. Войдите в систему ещё раз.';
  if (error.status === 403) return 'У вас недостаточно прав для этого действия.';
  if (error.status === 404) return error.message || 'Запрошенная запись не найдена.';
  if (error.status >= 500) return 'На сервере произошла ошибка. Попробуйте позже.';
  return error.message || 'Не удалось выполнить запрос.';
};
const productCategory = (product) => product?.category || product?.Category || null;
const productPrice = (product) => Number(product?.finalPrice ?? product?.price ?? 0);

function ProductCard({ product, onSelect }) {
  const [imageSrc, setImageSrc] = useState(product.image || '/picture.png');
  useEffect(() => setImageSrc(product.image || '/picture.png'), [product.image]);
  const stock = Number(product.stock || 0);
  const low = stock <= 3;
  const category = productCategory(product);
  return (
    <article className={`product-card ${low ? 'low-stock' : ''}`} onClick={() => onSelect(product.id)}
      tabIndex="0" role="button" onKeyDown={(event) => event.key === 'Enter' && onSelect(product.id)}>
      <img className="product-thumb" src={imageSrc} alt={product.name} onError={() => setImageSrc('/picture.png')} />
      <div>
        <h3 className="product-title">{product.manufacturerName || product.manufacturer || product.name} | {product.name}</h3>
        <div className="product-meta">
          <span>Категория: {category?.name || 'Без категории'}</span>
          <span className={low ? 'stock-alert' : ''}>Остаток: {stock > 5 ? 'много' : 'мало'} (всего {stock})</span>
          <span>Описание: {product.description || 'Описание не указано'}</span>
        </div>
      </div>
      <div className="product-price-col">
        {Number(product.discountPercent) > 0 && <span className="price-old">{money(product.price)}</span>}
        <span className="price-current">{money(productPrice(product))}</span>
        {Number(product.discountPercent) > 0
          ? <span className="discount-badge">Скидка −{Number(product.discountPercent)}%</span>
          : <span className="field-hint">Без скидки</span>}
      </div>
    </article>
  );
}

function App() {
  const [user, setUser] = useState(() => loadUser());
  const [screen, setScreen] = useState('catalog');
  const [prevScreen, setPrevScreen] = useState('catalog');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loginInput, setLoginInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [sortBy, setSortBy] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [fieldError, setFieldError] = useState('');
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  const isManager = user?.role === 'manager' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    document.title = `${COMPANY} — ${screen === 'orders' ? 'Заказы' : screen === 'detail' ? 'Карточка товара' : screen === 'login' ? 'Вход' : 'Каталог обуви'}`;
  }, [screen]);

  const loadCatalog = async () => {
    setCatalogLoading(true);
    try {
      const [categoryRows, productRows] = await Promise.all([
        api.getCategories(),
        api.getProducts({ search, categoryId, sort: sortBy }),
      ]);
      setCategories(categoryRows);
      setProducts(productRows);
    } catch (error) {
      setNotice({ type: 'error', title: 'Не удалось загрузить каталог', message: errorText(error) });
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => { loadCatalog(); }, [search, categoryId, sortBy]);
  useEffect(() => {
    if (user && screen === 'orders') loadOrders();
  }, [user, screen]);

  const loadOrders = async () => {
    if (!user) return;
    setOrdersLoading(true);
    try {
      const data = await api.getOrders(user.id);
      setOrders(data);
    } catch (error) {
      setNotice({ type: 'error', title: 'Не удалось загрузить заказы', message: errorText(error) });
    } finally {
      setOrdersLoading(false);
    }
  };

  const navigateTo = (next) => {
    setPrevScreen(screen);
    setScreen(next);
    setNotice(null);
    setFieldError('');
  };
  const handleBack = () => {
    setScreen(prevScreen || 'catalog');
    setNotice(null);
    setFieldError('');
  };
  const notify = (type, title, message) => setNotice({ type, title, message });

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError('');
    if (!loginInput.trim()) {
      setLoginError('Введите логин.');
      return;
    }
    setLoading(true);
    try {
      const loggedUser = await api.login(loginInput.trim());
      setUser(loggedUser);
      saveUser(loggedUser);
      setLoginInput('');
      setScreen('catalog');
      notify('info', 'Вход выполнен', `Добро пожаловать, ${loggedUser.fullName}.`);
    } catch (error) {
      setLoginError(error.status === 404 ? 'Пользователь с таким логином не найден.' : errorText(error));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    saveUser(null);
    setOrders([]);
    setSearch('');
    setCategoryId('all');
    setSortBy('');
    setScreen('catalog');
    setNotice(null);
  };

  const openProduct = async (id) => {
    setSelectedProductId(id);
    setSelectedProduct(null);
    setQuantity('1');
    setFieldError('');
    setPrevScreen(screen);
    setScreen('detail');
    setDetailLoading(true);
    try {
      const product = await api.getProduct(id);
      setSelectedProduct(product);
    } catch (error) {
      setFieldError(errorText(error));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateOrder = async () => {
    if (!user || !selectedProduct) return;
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > Number(selectedProduct.stock)) {
      setFieldError(`Введите целое число от 1 до ${selectedProduct.stock}.`);
      return;
    }
    setLoading(true);
    setFieldError('');
    try {
      await api.createOrder(user.id, selectedProduct.id, qty);
      notify('info', 'Заказ оформлен', `Заказ на ${qty} шт. товара «${selectedProduct.name}» создан.`);
      const freshProduct = await api.getProduct(selectedProduct.id);
      setSelectedProduct(freshProduct);
      setProducts((current) => current.map((item) => item.id === freshProduct.id ? freshProduct : item));
      setQuantity('1');
    } catch (error) {
      setFieldError(errorText(error));
    } finally {
      setLoading(false);
    }
  };

  const changeOrderStatus = async (order, status) => {
    if (!user) return;
    try {
      const updated = await api.updateOrder(user.id, order.id, status);
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, ...updated } : item));
      if (status === 'cancelled') {
        notify('info', 'Заказ отменён', 'Количество товара возвращено на склад.');
        await loadCatalog();
      } else {
        notify('info', 'Статус изменён', 'Заказ отмечен как выполненный.');
      }
    } catch (error) {
      notify('error', 'Не удалось изменить заказ', errorText(error));
    }
  };

  const removeOrder = async (order) => {
    if (!user) return;
    try {
      await api.deleteOrder(user.id, order.id);
      setOrders((current) => current.filter((item) => item.id !== order.id));
      notify('info', 'Заказ удалён', `Заказ №${order.id} удалён.`);
    } catch (error) {
      notify('error', 'Не удалось удалить заказ', errorText(error));
    }
  };

  const selectedProductCategory = productCategory(selectedProduct);

  return <div>
    <header className="app-header">
      <div className="brand" onClick={() => { setScreen('catalog'); setNotice(null); }} role="button" tabIndex="0">
        <img src="/logo.png" alt="Логотип" onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }} />
        <div><div className="brand-title">{COMPANY}</div><div className="brand-subtitle">Система оформления заказов</div></div>
      </div>
      <div className="header-actions">
        {user && <button className="btn" onClick={() => navigateTo('orders')}>Заказы</button>}
        {user
          ? <><div className="user-badge"><div className="user-fio">{user.fullName}</div><div className="user-role">{roleName(user.role)}</div></div><button className="btn" onClick={handleLogout}>Выйти</button></>
          : <button className="btn btn-primary" onClick={() => navigateTo('login')}>Войти</button>}
      </div>
    </header>

    <main className="container">
      {notice && <div className={`notice notice-${notice.type}`}><div className="notice-body"><span className="notice-icon">{notice.type === 'error' ? '⚠' : notice.type === 'warning' ? '!' : 'ℹ'}</span><div><strong>{notice.title}: </strong>{notice.message}</div></div><button className="btn" onClick={() => setNotice(null)}>Закрыть</button></div>}

      {screen === 'login' && <section className="panel login-box">
        <div className="page-bar"><h1>Вход в систему</h1><button className="btn" onClick={handleBack}>← Назад</button></div>
        <form onSubmit={handleLogin}>
          <label htmlFor="login-input"><strong>Логин пользователя</strong></label>
          <input id="login-input" className="input" value={loginInput} onChange={(event) => { setLoginInput(event.target.value); setLoginError(''); }} placeholder="Например: client1" autoComplete="username" />
          {loginError && <div className="field-error">{loginError}</div>}
          <button className="btn btn-primary full-width" type="submit" disabled={loading}>{loading ? 'Вход...' : 'Войти'}</button>
        </form>
        <p className="field-hint">Тестовые учётные записи: client1, client2, manager1, admin1. Пароль не требуется.</p>
      </section>}

      {screen === 'catalog' && <section>
        <div className="page-bar"><h1>Каталог обуви</h1><span className="field-hint">{user ? `Вы вошли как ${roleName(user.role)}` : 'Гостевой просмотр'}</span></div>
        {user && <div className="filters-bar">
          <input className="input" placeholder="Поиск по названию и описанию..." value={search} onChange={(event) => setSearch(event.target.value)} />
          <select className="select" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="all">Все категории</option>{categories.map((category) => <option key={category.id} value={String(category.id)}>{category.name}</option>)}
          </select>
          <select className="select" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value="">Цена: без сортировки</option><option value="price_asc">Цена: по возрастанию</option><option value="price_desc">Цена: по убыванию</option>
          </select>
        </div>}
        {catalogLoading ? <div className="panel">Загрузка...</div> : <div className="catalog-list">
          {products.map((product) => <ProductCard key={product.id} product={product} onSelect={openProduct} />)}
          {products.length === 0 && <div className="panel empty-state">По вашему запросу товары не найдены.</div>}
        </div>}
      </section>}

      {screen === 'detail' && <section className="panel">
        <div className="page-bar"><h1>Карточка товара</h1><button className="btn" onClick={handleBack}>← Назад</button></div>
        {detailLoading ? <p>Загрузка...</p> : selectedProduct ? <>
          <div className="detail-grid">
            <img className="detail-image" src={selectedProduct.image || '/picture.png'} alt={selectedProduct.name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = '/picture.png'; }} />
            <div>
              <h2>{selectedProduct.manufacturerName || selectedProduct.name} | {selectedProduct.name}</h2>
              <p>{selectedProduct.description || 'Описание не указано'}</p>
              <p><strong>Категория:</strong> {selectedProductCategory?.name || 'Без категории'}</p>
              <p><strong>Состав:</strong> {selectedProduct.composition || 'Не указан'}</p>
              <p><strong>Остаток:</strong> {selectedProduct.stock > 5 ? 'много' : 'мало'} ({selectedProduct.stock} шт.)</p>
              <p><strong>Цена:</strong> {money(productPrice(selectedProduct))} {Number(selectedProduct.discountPercent) > 0 && <span className="price-old">{money(selectedProduct.price)}</span>}</p>
              {Number(selectedProduct.stock) <= 3 && <div className="field-error">Осталось мало товара.</div>}
              {user ? <>
                <label htmlFor="quantity"><strong>Количество</strong></label>
                <input id="quantity" className="input quantity-input" type="number" min="1" max={selectedProduct.stock} step="1" value={quantity}
                  onChange={(event) => { setQuantity(event.target.value); setFieldError(''); }} />
                {fieldError && <div className="field-error">{fieldError}</div>}
                <div className="button-row"><button className="btn btn-primary" onClick={handleCreateOrder} disabled={loading || Number(selectedProduct.stock) <= 0}>{loading ? 'Оформление...' : 'Оформить заказ'}</button></div>
                {Number(selectedProduct.stock) <= 0 && <div className="field-error">Товара нет в наличии.</div>}
              </> : <div className="notice notice-info">Для оформления заказа войдите в систему.</div>}
            </div>
          </div>
        </> : <div className="field-error">{fieldError || 'Товар не найден.'}</div>}
      </section>}

      {screen === 'orders' && user && <section className="panel">
        <div className="page-bar"><h1>Заказы — {roleName(user.role)}</h1><button className="btn" onClick={handleBack}>← Назад</button></div>
        {ordersLoading ? <p>Загрузка...</p> : orders.length === 0 ? <p>Заказов пока нет.</p> : orders.map((order) => {
          const statusText = ({ new: 'Новый', completed: 'Выполнен', cancelled: 'Отменён' })[order.status] || order.status;
          const clientName = order.user?.fullName || order.user?.full_name || 'Клиент';
          const productName = order.product?.name || `Товар №${order.productId}`;
          return <article className="order-card" key={order.id}>
            <div className="order-heading">
              <div><strong>Заказ №{order.id}</strong><span>{clientName}</span></div>
              <div className="order-total"><strong>{money(order.totalPrice)}</strong><span>{new Date(order.createdAt).toLocaleString('ru-RU')}</span></div>
            </div>
            <div className="table-wrap"><table className="table"><thead><tr><th>Товар</th><th>Количество</th><th>Цена за единицу</th><th>Статус</th></tr></thead>
              <tbody><tr><td>{productName}</td><td>{order.quantity}</td><td>{money(order.unitPrice)}</td><td>{statusText}</td></tr></tbody></table></div>
            <div className="order-actions">
              {order.status !== 'cancelled' && order.status !== 'completed' && <button className="btn btn-danger" onClick={() => changeOrderStatus(order, 'cancelled')}>Отменить заказ</button>}
              {isManager && order.status === 'new' && <button className="btn btn-primary" onClick={() => changeOrderStatus(order, 'completed')}>Завершить</button>}
              {isAdmin && <button className="btn btn-danger" onClick={() => removeOrder(order)}>Удалить</button>}
            </div>
          </article>;
        })}
      </section>}
    </main>
  </div>;
}

export default App;
