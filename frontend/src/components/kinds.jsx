// The records that administrators manage: their columns, form fields and first values.
import { api } from '../api.js';
import { baht } from '../dates.js';
import { Field } from './Shared.jsx';
import ConnectAccount from './ConnectAccount.jsx';
import StaffTimes from './StaffTimes.jsx';

const active = (row) => (row.is_active ? 'Active' : 'Not active');

export const customers = {
  name: 'customer', plural: 'customers', path: '/customers', id: 'customer_id', paged: 'customers', search: 'Name, phone or email',
  inUse: 'A customer with appointments cannot be deleted. Make the customer not active instead.',
  columns: [
    { title: 'Name', value: (r) => r.full_name }, { title: 'Phone', value: (r) => r.phone, phone: 'right' }, { title: 'Email', value: (r) => r.email ?? 'No online account', phone: 'hide' },
    { title: 'Appointments', value: (r) => r.appointment_count, number: true, phone: 'hide' }, { title: 'Status', value: active, phone: 'hide' },
  ],
  values: (r) => ({ full_name: r.full_name ?? '', phone: r.phone ?? '', is_active: r.is_active ?? true }),
  fields: ({ field, check, isNew }) => (
    <>
      <Field label="Full name" {...field('full_name')} />
      <Field label="Phone" type="tel" {...field('phone')} />
      {!isNew && <label className="check"><input type="checkbox" {...check('is_active')} />Active: can log in and book</label>}
    </>
  ),
  below: (record, onNotice, done) => (
    <>
      <a className="btn" href={`#/appointments/c${record.customer_id}`}>See the appointments</a>
      {!record.email && <ConnectAccount customer={record} onConnected={done} />}
    </>
  ),
};

export const categories = {
  name: 'category', plural: 'categories', path: '/categories', id: 'category_id',
  inUse: 'A category with services cannot be deleted.',
  columns: [{ title: 'Category', value: (r) => r.category_name }, { title: 'Services', value: (r) => r.service_count, number: true }],
  values: (r) => ({ category_name: r.category_name ?? '' }),
  fields: ({ field }) => <Field label="Name" {...field('category_name')} />,
};

export const services = {
  name: 'service', plural: 'services', path: '/services', id: 'service_id', search: 'Service name',
  inUse: 'A service with appointments cannot be deleted. Hide it from customers instead.',
  extra: async (signal) => { const [groups, people] = await Promise.all([api.get('/categories', {}, signal), api.get('/staff', {}, signal)]); return { groups, people }; },
  columns: [
    { title: 'Service', value: (r) => r.service_name }, { title: 'Category', value: (r) => r.category_name, phone: 'hide' }, { title: 'Length', value: (r) => `${r.length_minutes} min`, number: true },
    { title: 'Price', value: (r) => baht(r.price), number: true, phone: 'end' }, { title: 'Staff', value: (r) => r.staff.map((s) => s.full_name).join(', ') || 'Nobody yet', phone: 'hide' }, { title: 'Customers', value: (r) => (r.is_active ? 'Can book' : 'Hidden'), phone: 'hide' },
  ],
  values: (r) => ({
    service_name: r.service_name ?? '', category_id: r.category_id ?? '', length_minutes: r.length_minutes ?? 60, price: r.price ?? '', description: r.description ?? '', is_active: r.is_active ?? true, staff_ids: r.staff?.map((s) => s.staff_id) ?? [],
  }),
  fields: ({ field, check, list, extra }) => (
    <>
      <Field label="Name" {...field('service_name')} />
      <Field label="Category" as="select" {...field('category_id')}><option value="">Choose one</option>{extra.groups?.map((g) => <option key={g.category_id} value={g.category_id}>{g.category_name}</option>)}</Field>
      <div className="two"><Field label="Length (minutes)" type="number" step="15" min="15" max="480" {...field('length_minutes')} /><Field label="Price (baht)" type="number" min="0" step="0.01" {...field('price')} /></div>
      <Field label="Description (optional)" as="textarea" rows="2" {...field('description')} />
      <fieldset><legend>Staff who can do this</legend>{extra.people?.filter((p) => p.is_active).map((p) => <label className="check" key={p.staff_id}><input type="checkbox" {...list('staff_ids', p.staff_id)} />{p.full_name}</label>)}</fieldset>
      <label className="check"><input type="checkbox" {...check('is_active')} />Customers can book this service</label>
    </>
  ),
};

export const staff = {
  name: 'staff member', plural: 'staff members', path: '/staff', id: 'staff_id', search: 'Name or email',
  inUse: 'A person with appointments cannot be deleted. Make the person not active instead.',
  extra: async (signal) => ({ services: await api.get('/services', {}, signal) }),
  columns: [
    { title: 'Name', value: (r) => r.full_name }, { title: 'Role', value: (r) => (r.role === 'staff' ? 'Staff' : 'Administrator'), phone: 'right' }, { title: 'Email', value: (r) => r.email, phone: 'hide' },
    { title: 'Services', value: (r) => r.services.map((s) => s.service_name).join(', ') || 'None', phone: 'hide' }, { title: 'Status', value: active, phone: 'hide' },
  ],
  values: (r) => ({ full_name: r.full_name ?? '', phone: r.phone ?? '', email: r.email ?? '', password: '', role: r.role ?? 'staff', is_active: r.is_active ?? true, service_ids: r.services?.map((s) => s.service_id) ?? [] }),
  fields: ({ field, check, list, extra, isNew }) => (
    <>
      <Field label="Full name" {...field('full_name')} />
      <Field label="Email" type="email" autoComplete="off" {...field('email')} />
      <Field label="Phone (optional)" type="tel" {...field('phone')} />
      <Field label={isNew ? 'First password' : 'New password (optional)'} type="password" autoComplete="new-password" hint={isNew ? 'At least 10 characters. The person can change it later.' : 'Leave empty to keep the old one.'} {...field('password')} />
      <Field label="Role" as="select" {...field('role')}><option value="staff">Staff</option><option value="administrator">Administrator</option></Field>
      <fieldset><legend>Services this person can do</legend>{extra.services?.map((s) => <label className="check" key={s.service_id}><input type="checkbox" {...list('service_ids', s.service_id)} />{s.service_name}</label>)}</fieldset>
      <label className="check"><input type="checkbox" {...check('is_active')} />Active: can log in and take appointments</label>
    </>
  ),
  below: (record, onNotice) => <StaffTimes staffId={record.staff_id} name={record.full_name} onNotice={onNotice} />,
};
