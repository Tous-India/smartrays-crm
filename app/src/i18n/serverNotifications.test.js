/**
 * Notification texts in Hindi (2026-12-08): the in-app list's `message` and
 * the banner's `title` + `body`, with the names, amounts and dates kept.
 */
const { localizeNotification } = require("./serverNotifications");
const { setLanguageNow } = require("./index");

describe("notifications in Hindi", () => {
  beforeEach(() => setLanguageNow("hi"));
  afterEach(() => setLanguageNow("en"));

  const message = (text) => localizeNotification({ message: text }).message;

  it("translates the push titles", () => {
    expect(localizeNotification({ title: "Leave approved", body: "x" }).title).toBe("छुट्टी मंज़ूर");
    expect(localizeNotification({ title: "Still checked in?" }).title).toBe("अभी भी चेक इन हैं?");
  });

  it("translates the person's own tracking-off warning (B6)", () => {
    expect(localizeNotification({ title: "Tracking is off" }).title).toBe("ट्रैकिंग बंद है");
    expect(message("Your location is off since 10:15 am. Turn it on so your work is counted.")).toBe(
      "10:15 am से आपकी लोकेशन बंद है। इसे चालू करें ताकि आपका काम गिना जाए।"
    );
    expect(message("Smartrays has not heard from your phone since 2:05 pm. Open the app so tracking can restart.")).toBe(
      "2:05 pm से आपके फ़ोन से कोई खबर नहीं आई। ऐप खोलें ताकि ट्रैकिंग फिर से चालू हो।"
    );
  });

  it("keeps names, dates and amounts", () => {
    expect(message("Your paid leave request (10 Dec 2026 to 10 Dec 2026) has been approved")).toBe(
      "आपकी पेड छुट्टी (10 दिसंबर 2026 से 10 दिसंबर 2026) मंज़ूर हो गई"
    );
    expect(message("Your unpaid leave request (3 Nov 2026 to 4 Nov 2026) has been declined — Too many on leave")).toBe(
      "आपकी बिना वेतन छुट्टी (3 नवंबर 2026 से 4 नवंबर 2026) नामंज़ूर हो गई — Too many on leave"
    );
    expect(message("Ravi Kumar requested paid leave (half day) from 9 Dec 2026 to 9 Dec 2026")).toBe(
      "Ravi Kumar ने 9 दिसंबर 2026 से 9 दिसंबर 2026 तक पेड छुट्टी माँगी (आधा दिन)"
    );
    expect(message("Your Fuel / Travel claim of ₹1,250 was approved")).toBe("आपका पेट्रोल / किराया का ₹1,250 खर्चा मंज़ूर हुआ");
    expect(message("Accounts Person entered a claim for you: ₹450, Fuel / Travel")).toBe("Accounts Person ने आपके लिए पेट्रोल / किराया का ₹450 खर्चा डाला");
    expect(message("Your Material claim of ₹480 was paid back")).toBe("आपके सामान के ₹480 खर्चे का पैसा वापस मिल गया");
    expect(message("Neha Arora assigned you: Site visit — Verma Villa (Site survey)")).toBe(
      "Neha Arora ने आपको काम दिया: Site visit — Verma Villa (Site survey)"
    );
    expect(
      message("Neha Arora assigned you a complaint — High priority, visit 25 Oct — Verma Villa, Sector 12, Noida")
    ).toBe("Neha Arora ने आपको शिकायत दी — ज़्यादा ज़रूरी, जाना है 25 अक्टूबर — Verma Villa, Sector 12, Noida");
    expect(message("Your shift has been open for 12 hours. Forgot to check out?")).toBe(
      "आपकी ड्यूटी 12 घंटे से चालू है। चेक आउट करना भूल गए?"
    );
    expect(message("Customer complaints: 2 new yesterday, 1 not assigned, 3 in progress, 0 past their visit date.")).toBe(
      "शिकायतें: कल 2 नई, 1 किसी को नहीं दी गईं, 3 पर काम चल रहा है, 0 का दिन निकल गया।"
    );
    expect(message("Amit Singh: complaint C-0042 is now Working")).toBe('Amit Singh: शिकायत C-0042 अब "काम चालू" है');
  });

  it("translates the late, early and admin-mark messages (owner, 2026-12-11)", () => {
    expect(message("Ravi Kumar checked in late (10:23 am) — reason: traffic")).toBe("Ravi Kumar ने देर से चेक इन किया (10:23 am) — कारण: traffic");
    expect(message("Ravi Kumar checked in a little late (10:03 am) — no reason given yet")).toBe(
      "Ravi Kumar ने थोड़ी देर से चेक इन किया (10:03 am) — अभी कारण नहीं दिया"
    );
    expect(message("Your late check-in on 10 Dec was counted as late.")).toBe("10 दिसंबर का आपका देर से चेक इन देरी में गिना गया।");
    expect(message("Your early check-out on 10 Dec was made a half day.")).toBe("10 दिसंबर का आपका जल्दी चेक आउट आधा दिन माना गया।");
    expect(message("Your attendance on 10 Dec was marked half day by the admin: Left for bank")).toBe(
      '10 दिसंबर की आपकी हाज़िरी एडमिन ने "आधा दिन" लगाई: Left for bank'
    );
    expect(message("Your leave (10 Dec 2026 to 10 Dec 2026) has been recorded as an unapproved absence — the day is unpaid")).toBe(
      "आपकी छुट्टी (10 दिसंबर 2026 से 10 दिसंबर 2026) बिना मंज़ूरी की गैरहाज़िरी मानी गई — उस दिन का वेतन नहीं मिलेगा"
    );
    expect(localizeNotification({ title: "Late check-in" }).title).toBe("देर से चेक इन");
  });

  it("translates the comp-off and short-leave messages (Part 2, 2026-12-11)", () => {
    expect(message("Your Sunday work on 06 Dec was approved: 1 comp-off added. Use it by 2027-03-31.")).toBe(
      "06 दिसंबर (रविवार) के काम को मंज़ूरी मिली: 1 कॉम्प-ऑफ़ जुड़ा। इसे 31 मार्च 2027 तक इस्तेमाल करें।"
    );
    expect(message("Ravi Kumar requested a short leave on 12 Dec 2026 from 10:30 for 1.5 h")).toBe(
      "Ravi Kumar ने 12 दिसंबर 2026 को 10:30 बजे से 1.5 घंटे की शॉर्ट लीव माँगी"
    );
    expect(message("Ravi Kumar requested comp-off leave from 9 Dec 2026 to 10 Dec 2026")).toBe(
      "Ravi Kumar ने 9 दिसंबर 2026 से 10 दिसंबर 2026 तक कॉम्प-ऑफ़ छुट्टी माँगी"
    );
    expect(message("Your comp_off leave request (9 Dec 2026 to 9 Dec 2026) has been approved")).toBe(
      "आपकी कॉम्प-ऑफ़ छुट्टी (9 दिसंबर 2026 से 9 दिसंबर 2026) मंज़ूर हो गई"
    );
  });

  it("translates a project's payment-due reminder (2026-12-11)", () => {
    expect(localizeNotification({ title: "Payment due", body: "x" }).title).toBe("पेमेंट बाकी");
    expect(message("Payment due: ₹1,20,000 pending on Sharma rooftop 5 kW (Sharma Residence).")).toBe(
      "पेमेंट बाकी: Sharma rooftop 5 kW (Sharma Residence) पर ₹1,20,000 आना बाकी है।"
    );
  });

  it("translates the AMC, warranty and cleaning-visit reminders (app B3, 2026-12-11)", () => {
    expect(localizeNotification({ title: "AMC renewal due" }).title).toBe("AMC रिन्यू करना है");
    expect(localizeNotification({ title: "Warranty ending" }).title).toBe("वारंटी खत्म हो रही है");
    expect(message("AMC for Sharma Residence ends on 5 Jan 2027 (in 25 days). Please renew it.")).toBe(
      "Sharma Residence का AMC 5 जनवरी 2027 को खत्म हो रहा है (25 दिन में)। कृपया रिन्यू करें।"
    );
    expect(message("System warranty for Joshi Traders ends on 12 Dec 2026 (tomorrow).")).toBe("Joshi Traders के सिस्टम की वारंटी 12 दिसंबर 2026 को खत्म हो रही है (कल)।");
    expect(message("AMC cleaning visit for Sharma Residence on 18 Dec 2026 has been added to your services.")).toBe(
      "Sharma Residence की AMC सफ़ाई 18 दिसंबर 2026 को है — आपके कामों में जोड़ दी गई है।"
    );
    expect(message("AMC visit (Inverter check) for Sharma Residence on 18 Dec 2026 has been added to your services.")).toBe(
      "Sharma Residence का AMC काम (इन्वर्टर की जाँच) 18 दिसंबर 2026 को है — आपके कामों में जोड़ दिया गया है।"
    );
  });

  it("leaves an unknown text as the server wrote it", () => {
    expect(message("Something new the server says")).toBe("Something new the server says");
  });

  it("changes nothing in English", () => {
    setLanguageNow("en");
    const notification = { title: "Leave approved", message: "Your paid leave request (10 Dec 2026 to 10 Dec 2026) has been approved" };
    expect(localizeNotification(notification)).toBe(notification);
  });

  it("translates being put on a project or an AMC (18 Dec 2026)", () => {
    expect(localizeNotification({ title: "Project assigned to you" }).title).toBe("आपको प्रोजेक्ट मिला");
    expect(message('You are the project manager for project "Sharma 5 kW"')).toBe('आप प्रोजेक्ट "Sharma 5 kW" के प्रोजेक्ट मैनेजर हैं');
    expect(message('You are on the team for project "Sharma 5 kW"')).toBe('आप प्रोजेक्ट "Sharma 5 kW" की टीम में हैं');
    expect(message("You are on the AMC for Sharma Residence")).toBe("आप Sharma Residence के AMC पर हैं");
  });
});
