// Business rule: a student email address must be valid.
// Returns the clean address in small letters, or throws a message.

export function checkEmail(value) {
  const email = String(value).trim().toLowerCase();
  const parts = email.split('@');
  if (parts.length !== 2) throw 'Enter an email with one @, such as name@example.com';

  const [name, domain] = parts;
  if (!/^[a-z0-9._%+'-]{1,64}$/.test(name)) throw 'The part before @ is empty, too long or has characters that are not allowed';
  if (name.startsWith('.') || name.endsWith('.') || name.includes('..')) throw 'Check the dots before @';

  const labels = domain.split('.');
  const labelsOk = labels.every((label) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  if (labels.length < 2 || !labelsOk || !/^([a-z]{2,}|xn--[a-z0-9-]+)$/.test(labels.at(-1))) throw 'Check the part after @, such as example.com';

  if (email.length > 254) throw 'Use 254 characters or fewer';
  return email;
}
