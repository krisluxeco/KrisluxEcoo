export const metadata = {
  title: "Driver",
  robots: { index: false, follow: false },
};
// Lets the bottom bar sit above the home line of newer phones.
export const viewport = { viewportFit: "cover" };

export default function DriverLayout({ children }) {
  return children;
}
