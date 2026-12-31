// The header, the menu of each role, and the page for the current address.
// Hiding a page here is only for comfort. The backend checks every permission.
import { useCallback, useEffect, useState } from 'react';
import { api, whenLoginNeeded } from './api.js';
import AccountForm from './components/AccountForm.jsx';
import Appointments from './components/Appointments.jsx';
import Book from './components/Book.jsx';
import Dashboard from './components/Dashboard.jsx';
import * as kinds from './components/kinds.jsx';
import Manager from './components/Manager.jsx';
import MyAppointments from './components/MyAppointments.jsx';
import Profile from './components/Profile.jsx';
import Schedule from './components/Schedule.jsx';
import ServiceMenu from './components/ServiceMenu.jsx';
import { ErrorBoundary, ErrorMessage, Loading, Success } from './components/Shared.jsx';
import { useLoad } from './hooks/useLoad.js';
import { go, usePage } from './hooks/usePage.js';

const TITLES = {
  '': 'Services and prices', login: 'Log in', register: 'Create an account', book: 'Book an appointment', 'my-appointments': 'My appointments', schedule: 'Schedule', numbers: 'My numbers', dashboard: 'Dashboard',
  appointments: 'Appointments', customers: 'Customers', services: 'Services', categories: 'Categories', staff: 'Staff', profile: 'Profile',
};
const MENU = {
  visitor: ['', 'login', 'register'],
  customer: ['', 'book', 'my-appointments', 'profile'],
  staff: ['schedule', 'numbers', 'profile'],
  administrator: ['dashboard', 'schedule', 'appointments', 'customers', 'services', 'categories', 'staff', 'profile'],
};
const SHORT = { '': 'Services', book: 'Book' };
const HOME = { customer: 'my-appointments', staff: 'schedule', administrator: 'dashboard' };

export default function App() {
  const page = usePage();
  const first = useLoad(useCallback((signal) => api.get('/me', {}, signal), [])); // is somebody already logged in?
  const [user, setUser] = useState(undefined); // undefined until the first answer, null for a visitor
  const [notice, setNotice] = useState('');
  const { name } = page;

  useEffect(() => { if (first.data && user === undefined) setUser(first.data.user); }, [first.data, user]);
  useEffect(() => whenLoginNeeded(() => { setUser(null); setNotice('Your login has ended. Log in again to continue.'); }), []);
  useEffect(() => { document.title = `${TITLES[name] ?? 'Page not found'} - Salon Chaba`; window.scrollTo(0, 0); }, [name]);
  // A message disappears when it has been read
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  // After a login, the page that was asked for opens, or else the first page of the role
  useEffect(() => { if (user && (['login', 'register'].includes(name) || (name === '' && user.role !== 'customer'))) go(`/${HOME[user.role]}`); }, [user, name]);

  if (user === undefined) return <main className="in">{first.error ? <ErrorMessage error={first.error} onRetry={first.reload} /> : <Loading />}</main>;

  const role = user?.role ?? 'visitor';
  const admin = role === 'administrator';
  const menu = MENU[role];
  const adding = admin && name === 'appointments' && page.rest === 'new';
  const loggedIn = (account) => { setNotice(''); setUser(account); };
  async function logout() {
    try {
      await api.post('/auth/logout');
      setUser(null);
      setNotice('You are logged out.');
      go('/login');
    } catch (problem) {
      setNotice(problem.message);
    }
  }

  function content() {
    if (!(name in TITLES)) return <p>There is no page at this address. <a href="#/">Go to the first page</a></p>;
    if (!user && !menu.includes(name)) return <AccountForm notice={notice || 'Log in to continue.'} onLoggedIn={loggedIn} />;
    if (!menu.includes(name)) return <p>Your account does not include this page. <a href={`#/${HOME[role]}`}>Go to your first page</a></p>;
    if (adding) return <Book admin onBooked={setNotice} />;
    switch (name) {
      case '': return <ServiceMenu />;
      case 'login': case 'register': return user ? <Loading /> : <AccountForm key={name} signUp={name === 'register'} notice={notice} onLoggedIn={loggedIn} />;
      case 'book': return <Book key={page.id} firstService={page.id} onBooked={setNotice} />;
      case 'my-appointments': return <MyAppointments onNotice={setNotice} />;
      case 'schedule': return <Schedule admin={admin} onNotice={setNotice} />;
      case 'numbers': case 'dashboard': return <Dashboard admin={admin} />;
      case 'appointments': return <Appointments key={page.rest} start={page.rest} onNotice={setNotice} />;
      case 'profile': return <Profile user={user} onSaved={setUser} onNotice={setNotice} />;
      default: return <Manager key={name} kind={kinds[name]} onNotice={setNotice} />;
    }
  }

  const title = !user && name in TITLES && !menu.includes(name) ? 'Log in' : adding ? 'New appointment' : TITLES[name] ?? 'Page not found';
  return (
    <>
      <header>
        <div className="in">
          <a className="brand" href="#/">Salon Chaba</a>
          <nav aria-label="Main">{menu.map((item) => <a key={item} href={`#/${item}`} aria-current={item === name ? 'page' : undefined}>{SHORT[item] ?? TITLES[item]}</a>)}</nav>
          {user && <div className="who"><span>{user.full_name}</span><button type="button" onClick={logout}>Log out</button></div>}
        </div>
      </header>
      <main className="in">
        <div className="top">
          <h1>{title}</h1>
          {name === 'my-appointments' && user && <a className="btn main" href="#/book">Book an appointment</a>}
          {name === 'appointments' && admin && (adding ? <a className="btn" href="#/appointments">Back to appointments</a> : <a className="btn main" href="#/appointments/new">New appointment</a>)}
        </div>
        {user && <Success>{notice}</Success>}
        <ErrorBoundary key={`${name}-${page.rest}`}>{content()}</ErrorBoundary>
      </main>
    </>
  );
}
