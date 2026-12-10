import BrandLogo from "../../../components/BrandLogo";

// Text colour goes on an inner <span>, never on a <button> itself: antd's
// global reset sets `button { color: inherit }` outside any CSS layer, which
// beats Tailwind's layered text-* utilities on a button element.
//
// Spacing (2026-12-10): antd's reset.css is unlayered too, so it also beats
// Tailwind margins on <p> (`margin-top: 0`) and <fieldset> (`margin: 0`).
// These pages space their blocks with flex `gap` and padding, never mt-/mb-
// on a p or a fieldset.

/** The frame of the customer-facing complaint pages: a centred card with the logo on top. */
function PublicShell({ children }) {
  return (
    <div className="min-h-screen bg-[#f3f5f9] px-3 py-5 text-[#1f2937] sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-lg">
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,24,40,0.06),0_8px_24px_rgba(16,24,40,0.08)] ring-1 ring-black/5">
          <header className="flex items-center justify-center border-b border-gray-100 px-5 py-4">
            <BrandLogo layout="horizontal" className="w-36" />
          </header>
          <main className="px-4 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-7">{children}</main>
        </div>
        <p className="pt-6 text-center text-xs text-gray-500">Smartrays Solutions · Rooftop solar</p>
      </div>
    </div>
  );
}

export default PublicShell;
