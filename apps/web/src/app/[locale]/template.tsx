export default function LocaleTemplate({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <div className="page-transition">{children}</div>;
}
