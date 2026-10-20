import './globals.css';
import NavBar from '../components/NavBar';
import AudioProvider from '@/context/AudioProvider';

export const metadata = {
  title: 'Kexyz – Custom Keyboard Sounds',
  description: 'Customize your typing experience with unique sound packs.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="antialiased">
      <body className="flex flex-col min-h-screen">
        <AudioProvider>
          <NavBar />
          {children}
        </AudioProvider>
      </body>
    </html>
  );
}
