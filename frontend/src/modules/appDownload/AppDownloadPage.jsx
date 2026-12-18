import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, App, Button, Collapse, Drawer, QRCode, Skeleton } from "antd";
import { AndroidFilled, AppleFilled, CheckOutlined, CopyOutlined, DownloadOutlined, PlusSquareOutlined } from "@ant-design/icons";
import logo from "../../assets/logo-horizontal.png";
import { BATTERY_BRANDS, STEPS, TEXT } from "./appDownload.text";
import { DEFAULT_APK, OLD_PHONE_APK, appPageUrl, formatSize, isIosSafari, isStandalone, useAppVersion, visitorPlatform } from "./appDownload.utils";

// English only (owner, 12 Dec 2026): no language switch on this page.
const language = "en";

/** Keeps the page out of search engines (the server also sends X-Robots-Tag). */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = "Smartrays app";
    return () => {
      meta.remove();
      document.title = previousTitle;
    };
  }, []);
}

function StepImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={`/app/steps/${src}`}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="mt-3 w-full max-w-[240px] rounded-xl border border-ink-200 shadow-card"
    />
  );
}

/** The iPhone Share button: a square with an arrow up (as Safari draws it). */
function ShareIcon({ className = "" }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1" />
    </svg>
  );
}

const IOS_STEPS = [
  { icon: <ShareIcon />, title: "Tap the Share button", text: "At the bottom of Safari (at the top on an iPad)." },
  { icon: <PlusSquareOutlined />, title: "Tap “Add to Home Screen”", text: "Scroll down the list if you don't see it." },
  { icon: <CheckOutlined />, title: "Tap “Add”", text: "Top right corner." },
];

/** One size for both card buttons: 40px tall, 15px text, 10px 20px padding;
 *  full width on a phone, auto width (left-aligned) from sm up. */
const CARD_BUTTON = "!h-10 !px-5 !py-2.5 !text-[15px] !font-semibold w-full sm:w-auto";

/** A platform card: icon in a pastel circle, title, one line, then its action. */
function PlatformCard({ icon, tone, title, subtitle, children, testId }) {
  return (
    <section className="flex flex-col rounded-xl border border-ink-200 bg-white p-5 shadow-card" data-testid={testId}>
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl ${tone}`}>{icon}</span>
        <div className="min-w-0">
          <h2 className="m-0 text-lg font-semibold !leading-6 text-ink-900">{title}</h2>
          <p className="m-0 mt-0.5 text-sm leading-5 text-ink-600">{subtitle}</p>
        </div>
      </div>
      {/* Content sits ~20px under the title; the grid keeps both cards the
          same height, so any spare room is left at the bottom. */}
      <div className="mt-5 flex flex-col items-stretch sm:items-start">{children}</div>
    </section>
  );
}

function AndroidCard({ info, isLoading, text }) {
  const oldPhone = info?.files?.["armeabi-v7a"];
  return (
    <PlatformCard
      icon={<AndroidFilled />}
      tone="bg-success-bg text-success-fg"
      title="Android"
      subtitle={info ? `Version ${info.version}` : text.downloadNote}
      testId="app-card-android"
    >
      {isLoading ? (
        <Skeleton.Button active className="!h-10 !w-full sm:!w-52" />
      ) : info ? (
        <div className="flex flex-col items-stretch gap-3 self-stretch sm:items-start">
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            href={info.url || DEFAULT_APK}
            download="Smartrays.apk"
            className={CARD_BUTTON}
            data-testid="app-page-download"
          >
            Download for Android
          </Button>
          <p className="!m-0 text-xs text-ink-600" data-testid="app-page-meta">
            {text.version} {info.version} ({info.build}) · {formatSize(info.size)} · {text.downloadNote}
          </p>
          {oldPhone && (
            <a href={oldPhone.url || OLD_PHONE_APK} download="Smartrays.apk" className="!m-0 block text-sm" data-testid="app-page-old-phone">
              Older phone? Download this version ({formatSize(oldPhone.size)})
            </a>
          )}
        </div>
      ) : (
        <Alert type="warning" showIcon message={text.missing} className="self-stretch" />
      )}
    </PlatformCard>
  );
}

/**
 * iPhone (18 Dec 2026): no download — the CRM installs from Safari as a
 * Home Screen app. What the card offers depends on where it is opened.
 */
function IphoneCard({ platform, pageUrl }) {
  const { message } = App.useApp();
  const [sheetOpen, setSheetOpen] = useState(false);
  const installed = platform === "iphone" && isStandalone();
  const inSafari = isIosSafari();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(pageUrl);
      message.success("Link copied — paste it in Safari");
    } catch {
      message.error("Could not copy. Press and hold the link to copy it.");
    }
  }

  let body;
  if (installed) {
    body = (
      <div className="flex items-center justify-center gap-2 self-stretch rounded-lg border border-success-border bg-success-bg px-3 py-2.5 text-sm font-semibold text-success-fg" data-testid="app-iphone-installed">
        <CheckOutlined /> Installed ✓
      </div>
    );
  } else if (platform === "iphone" && inSafari) {
    body = (
      <Button type="primary" icon={<AppleFilled />} onClick={() => setSheetOpen(true)} className={CARD_BUTTON} data-testid="app-iphone-install">
        Install on iPhone
      </Button>
    );
  } else if (platform === "iphone") {
    body = (
      <div className="self-stretch" data-testid="app-iphone-open-safari">
        <p className="m-0 text-sm font-medium text-ink-900">Open this page in Safari to install</p>
        <p className="m-0 mt-1 text-xs text-ink-600">This browser can't add apps to the Home Screen. Copy the link, open Safari and paste it.</p>
        <div className="mt-3 flex gap-2">
          <code className="min-w-0 flex-1 truncate rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-900">{pageUrl}</code>
          <Button icon={<CopyOutlined />} onClick={copyLink} data-testid="app-iphone-copy">
            Copy link
          </Button>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex items-center gap-4 self-stretch" data-testid="app-iphone-qr">
        <QRCode type="svg" value={pageUrl} size={120} bordered={false} className="shrink-0 !p-0" data-testid="app-page-qr" />
        <div className="min-w-0">
          <p className="m-0 text-sm font-medium text-ink-900">Scan with your iPhone camera</p>
          <p className="m-0 mt-1 text-xs text-ink-600">It opens this page in Safari with the install button.</p>
          <p className="m-0 mt-1 break-all text-xs text-navy-700">{pageUrl}</p>
        </div>
      </div>
    );
  }

  return (
    <PlatformCard icon={<AppleFilled />} tone="bg-ink-100 text-ink-900" title="iPhone" subtitle="No download needed — install from Safari" testId="app-card-iphone">
      {body}
      <Drawer
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        placement="bottom"
        height="auto"
        title="Install on iPhone"
        styles={{ body: { paddingTop: 12 } }}
        data-testid="app-iphone-sheet"
      >
        <ol className="m-0 list-none space-y-3 p-0">
          {IOS_STEPS.map((step, index) => (
            <li key={step.title} className="flex items-center gap-3" data-testid="app-iphone-step">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-50 text-lg text-navy-700">{step.icon}</span>
              <div className="min-w-0">
                <div className="text-[15px] font-semibold text-ink-900">
                  {index + 1}. {step.title}
                </div>
                <div className="text-xs text-ink-600">{step.text}</div>
              </div>
            </li>
          ))}
        </ol>
        <p className="m-0 mt-4 rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">Then open Smartrays CRM from the Home Screen and sign in.</p>
      </Drawer>
    </PlatformCard>
  );
}

/**
 * The "Get the mobile app" page (/app, public, noindex). Since 18 Dec 2026
 * two cards: Android (the APK) and iPhone (install from Safari), the one for
 * this phone first. Below them, the Android install and battery steps and the
 * file's SHA-256 (not on an iPhone).
 */
function AppDownloadPage() {
  useNoIndex();
  const [copied, setCopied] = useState(false);
  const { info, isLoading } = useAppVersion();
  const text = TEXT[language];
  const platform = visitorPlatform();
  const pageUrl = appPageUrl();

  async function copySha() {
    try {
      await navigator.clipboard.writeText(info.sha256);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the hash is selectable text */
    }
  }

  const oldPhone = info?.files?.["armeabi-v7a"];
  const android = <AndroidCard key="android" info={info} isLoading={isLoading} text={text} />;
  const iphone = <IphoneCard key="iphone" platform={platform} pageUrl={pageUrl} />;
  const showAndroidHelp = platform !== "iphone";

  return (
    <div className="min-h-screen bg-canvas" lang={language}>
      <header className="flex items-center justify-between gap-3 border-b border-ink-200 bg-white px-4 py-3 sm:px-6">
        <img src={logo} alt="Smartrays" className="h-7 w-auto" />
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6 sm:px-6">
        <div className="flex items-center gap-4">
          <img src="/app/icon.png" alt="" className="h-14 w-14 shrink-0 rounded-2xl shadow-card" />
          <div className="min-w-0">
            <h1 className="m-0 font-display text-2xl font-bold text-ink-900">{text.title}</h1>
            <p className="m-0 mt-1 text-sm text-ink-600">{text.subtitle}</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2" data-testid="app-cards" data-platform={platform}>
          {platform === "iphone" ? [iphone, android] : [android, iphone]}
        </div>

        {showAndroidHelp && (
          <>
          <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-card sm:p-6">
            <h2 className="m-0 text-lg font-semibold text-ink-900">{text.stepsTitle}</h2>
            <p className="m-0 mt-1 text-sm text-ink-600">{text.stepsIntro}</p>
            <ol className="m-0 mt-4 list-none space-y-5 p-0">
              {STEPS.map((step, index) => (
                <li key={step.image} className="flex gap-3" data-testid="app-page-step">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-700 text-sm font-semibold text-white">{index + 1}</span>
                  <div className="min-w-0">
                    <h3 className="m-0 text-[15px] font-semibold leading-8 text-ink-900">{step[language].title}</h3>
                    <p className="m-0 text-sm text-ink-700">{step[language].text}</p>
                    <StepImage src={step.image} alt={step[language].title} />
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-card sm:p-6">
            <h2 className="m-0 text-lg font-semibold text-ink-900">{text.batteryTitle}</h2>
            <p className="m-0 mt-1 text-sm text-ink-600">{text.batteryIntro}</p>
            <Collapse
              className="!mt-4"
              items={BATTERY_BRANDS.map((brand) => ({ key: brand.brand, label: <span className="font-medium">{brand.brand}</span>, children: <p className="m-0 text-sm">{brand[language]}</p> }))}
            />
            <a href="https://dontkillmyapp.com" target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm">
              {text.batteryMore}
            </a>
          </section>
          </>
        )}

        {showAndroidHelp && info?.sha256 && (
          <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-card sm:p-6" data-testid="app-page-sha">
            <h2 className="m-0 text-base font-semibold text-ink-900">{text.verifyTitle}</h2>
            <p className="m-0 mt-1 text-sm text-ink-600">{text.verifyText}</p>
            <div className="mt-2 flex items-start gap-2">
              <code className="min-w-0 flex-1 break-all rounded-lg bg-ink-50 px-3 py-2 font-mono text-xs text-ink-900">{info.sha256}</code>
              <Button icon={copied ? <CheckOutlined /> : <CopyOutlined />} onClick={copySha}>
                {copied ? text.copied : text.copy}
              </Button>
            </div>
            {oldPhone?.sha256 && (
              <p className="m-0 mt-2 break-all text-xs text-ink-600">
                {text.oldPhoneShort}: <code className="font-mono">{oldPhone.sha256}</code>
              </p>
            )}
            {info.releaseDate && (
              <p className="m-0 mt-2 text-xs text-ink-600">
                {text.released}: {info.releaseDate}
              </p>
            )}
          </section>
        )}

        <Link to="/" className="self-center text-sm">
          {text.openCrm}
        </Link>
      </main>
    </div>
  );
}

export default AppDownloadPage;
