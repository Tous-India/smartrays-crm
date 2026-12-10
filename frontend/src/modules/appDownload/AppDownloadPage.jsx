import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, Collapse, QRCode, Skeleton } from "antd";
import { AndroidFilled, AppleFilled, CheckOutlined, CopyOutlined, DownloadOutlined } from "@ant-design/icons";
import logo from "../../assets/logo-horizontal.png";
import { BATTERY_BRANDS, STEPS, TEXT } from "./appDownload.text";
import { DEFAULT_APK, OLD_PHONE_APK, appPageUrl, formatSize, isAppleMobile, useAppVersion } from "./appDownload.utils";

const LANGUAGE_KEY = "smartrays.appPage.language";

function readLanguage() {
  try {
    return localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "hi";
  } catch {
    return "hi";
  }
}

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

/**
 * Public Android app download page (2026-12-10): no login, noindex. Big
 * download button with version and size, a QR code of this page for the office
 * screen, install steps with pictures in Hindi and English, per-brand battery
 * steps, and the SHA-256 to check the file. On an iPhone: "Android only for now".
 */
function AppDownloadPage() {
  useNoIndex();
  const [language, setLanguage] = useState(readLanguage);
  const [copied, setCopied] = useState(false);
  const { info, isLoading } = useAppVersion();
  const text = TEXT[language];
  const apple = isAppleMobile();
  const pageUrl = appPageUrl();

  function switchLanguage() {
    const next = language === "hi" ? "en" : "hi";
    setLanguage(next);
    try {
      localStorage.setItem(LANGUAGE_KEY, next);
    } catch {
      /* private mode: the choice lasts for this visit */
    }
  }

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

  return (
    <div className="min-h-screen bg-canvas" lang={language}>
      <header className="flex items-center justify-between gap-3 border-b border-ink-200 bg-white px-4 py-3 sm:px-6">
        <img src={logo} alt="Smartrays" className="h-7 w-auto" />
        <Button onClick={switchLanguage} data-testid="app-page-language">
          {text.language}
        </Button>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-6 sm:px-6">
        <section className="rounded-xl border border-ink-200 bg-white p-5 shadow-card sm:p-6">
          <div className="flex items-center gap-4">
            <img src="/app/icon.png" alt="" className="h-16 w-16 shrink-0 rounded-2xl shadow-card" />
            <div className="min-w-0">
              <h1 className="m-0 font-display text-2xl font-bold text-ink-900">{text.title}</h1>
              <p className="m-0 mt-1 text-sm text-ink-600">{text.subtitle}</p>
            </div>
          </div>

          {apple ? (
            <Alert
              className="!mt-5"
              type="info"
              showIcon
              icon={<AppleFilled />}
              message={<span className="font-semibold">{text.iphoneTitle}</span>}
              description={text.iphoneText}
              data-testid="app-page-iphone"
            />
          ) : isLoading ? (
            <Skeleton.Button active block size="large" className="!mt-5 !h-14" />
          ) : info ? (
            <>
              <Button
                type="primary"
                size="large"
                block
                icon={<DownloadOutlined />}
                href={info.url || DEFAULT_APK}
                download="Smartrays.apk"
                className="!mt-5 !h-14 !text-base !font-semibold"
                data-testid="app-page-download"
              >
                {text.download}
              </Button>
              <dl className="m-0 mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-ink-600" data-testid="app-page-meta">
                <div>
                  <dt className="inline">{text.version}: </dt>
                  <dd className="inline font-semibold text-ink-900">
                    {info.version} ({info.build})
                  </dd>
                </div>
                <div>
                  <dt className="inline">{text.size}: </dt>
                  <dd className="inline font-semibold text-ink-900">{formatSize(info.size)}</dd>
                </div>
                <div className="inline-flex items-center gap-1">
                  <AndroidFilled className="text-success-fg" /> {text.downloadNote}
                </div>
              </dl>
              {oldPhone && (
                <a href={oldPhone.url || OLD_PHONE_APK} download="Smartrays.apk" className="mt-3 block text-center text-sm" data-testid="app-page-old-phone">
                  {text.oldPhone} ({formatSize(oldPhone.size)})
                </a>
              )}
            </>
          ) : (
            <Alert className="!mt-5" type="warning" showIcon message={text.missing} />
          )}
        </section>

        <section className="flex flex-col items-center gap-4 rounded-xl border border-ink-200 bg-white p-5 shadow-card sm:flex-row sm:p-6">
          <QRCode type="svg" value={pageUrl} size={168} bordered={false} className="shrink-0" data-testid="app-page-qr" />
          <div className="text-center sm:text-left">
            <h2 className="m-0 text-base font-semibold text-ink-900">{text.qrTitle}</h2>
            <p className="m-0 mt-1 text-sm text-ink-600">{text.qrText}</p>
            <p className="m-0 mt-2 break-all text-sm font-medium text-navy-800">{pageUrl}</p>
          </div>
        </section>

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

        {info?.sha256 && (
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
