// Placeholders look like "[ ... ]"; don't turn those into live links.
const isReal = value => Boolean(value) && !value.trim().startsWith('[');

function ContactLink({ kind, value }) {
  if (!isReal(value)) return <span className="block">{value}</span>;
  const href = kind === 'email' ? `mailto:${value}` : `tel:${value.replace(/[^\d+]/g, '')}`;
  return (
    <a href={href} className="block transition-colors hover:text-paper">
      {value}
    </a>
  );
}

// Name and subtitle, then phone and email (clickable once they hold real values).
export default function ContactBlock({ title, subtitle, phone, email, children }) {
  return (
    <div className="break-words text-sm leading-tight">
      {title && <p className="text-paper">{title}</p>}
      {subtitle && <p className="text-paper/50">{subtitle}</p>}
      <div className="mt-4 text-paper/80">
        <ContactLink kind="phone" value={phone} />
        <ContactLink kind="email" value={email} />
      </div>
      {children}
    </div>
  );
}
