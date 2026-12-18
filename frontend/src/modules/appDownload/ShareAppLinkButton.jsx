import { useState } from "react";
import { App, Button, Input, Modal, QRCode } from "antd";
import { CopyOutlined, MobileOutlined, WhatsAppOutlined } from "@ant-design/icons";
import { appPageUrl, shareMessage, whatsappUrl } from "./appDownload.utils";

/**
 * "Share app link" (2026-12-10), for the admin on the Users page: the /app
 * link (Android and iPhone, 18 Dec 2026) with a prefilled message, sent through WhatsApp,
 * copied, or shown as a QR code to scan.
 */
function ShareAppLinkButton() {
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const url = appPageUrl();
  const text = shareMessage(url);

  async function copy(value, done) {
    try {
      await navigator.clipboard.writeText(value);
      message.success(done);
    } catch {
      message.error("Could not copy. Select the text and copy it.");
    }
  }

  return (
    <>
      <Button icon={<MobileOutlined />} onClick={() => setOpen(true)}>
        Share app link
      </Button>
      <Modal open={open} onCancel={() => setOpen(false)} footer={null} title="Share the Smartrays app" width={440} destroyOnHidden>
        <p className="mb-3 mt-0 text-sm text-ink-600">One link for everyone: on Android it downloads the app, on an iPhone it shows how to install from Safari.</p>
        <div className="flex justify-center">
          <QRCode type="svg" value={url} size={180} data-testid="share-app-qr" />
        </div>
        <div className="mt-3 flex gap-2">
          <Input value={url} readOnly aria-label="App page link" />
          <Button icon={<CopyOutlined />} onClick={() => copy(url, "Link copied")}>
            Copy link
          </Button>
        </div>
        <Input.TextArea value={text} readOnly autoSize={{ minRows: 4, maxRows: 8 }} className="!mt-3 !text-sm" aria-label="Message" />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="primary" icon={<WhatsAppOutlined />} href={whatsappUrl(text)} target="_blank" rel="noreferrer" data-testid="share-app-whatsapp">
            Send on WhatsApp
          </Button>
          <Button icon={<CopyOutlined />} onClick={() => copy(text, "Message copied")}>
            Copy message
          </Button>
        </div>
      </Modal>
    </>
  );
}

export default ShareAppLinkButton;
