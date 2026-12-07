/**
 * Pages the phone apps show inside themselves. No menu, footer or links to
 * pricing and sign-up: inside the app those would be a way to pay outside
 * the store, which the App Store does not allow.
 */
export default function InAppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <main className="min-h-dvh">{children}</main>;
}
