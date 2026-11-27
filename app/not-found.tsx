import Link from 'next/link';
import Shape from '@/components/Shape';
import SiteHeader from '@/components/SiteHeader';

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="page flex min-h-[60vh] flex-col items-start justify-center gap-6 py-24"
      >
        <div className="flex gap-3">
          <Shape kind="circle" size={40} />
          <Shape kind="square" size={40} />
          <Shape kind="triangle" size={40} />
        </div>
        <h1 className="section-title">Nothing here.</h1>
        <Link href="/" className="btn lift bg-blue text-white">
          Back home
        </Link>
      </main>
    </>
  );
}
