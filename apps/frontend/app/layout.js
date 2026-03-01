import './globals.css';

export const metadata = {
  title: 'MyCam Studio',
  description: 'Camo Studio-inspired local camera app with AI layer tools'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
