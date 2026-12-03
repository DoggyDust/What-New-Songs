# What New Songs

Track new singles, albums, and EPs from the artists you follow in one clean timeline — available as a desktop app (macOS, Windows, Linux) and as a mobile/web app.

---

## 1. How to Get Spotify API Credentials (Required)

What New Songs connects directly from your device to Spotify using your own free Spotify Developer credentials. Your keys stay stored locally on your device.

### Step-by-Step Setup
1. **Open the Spotify Developer Dashboard**
   - Go to [https://developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) and sign in with your regular Spotify account (free or Premium both work).
2. **Create a New App**
   - Click the **Create app** button.
   - **App name**: Enter any name you like (for example, `What New Songs`).
   - **App description**: Enter a short note (for example, `Music artist song release tracker`).
   - **Redirect URI**: Enter exactly:
     ```text
     http://127.0.0.1:8888/callback
     ```
     Click **Add** next to the URI field.
   - **Which API/SDKs are you planning to use?**: Check **Web API**.
   - Accept the Developer Terms of Service and click **Save**.
3. **Copy Your Client ID and Client Secret**
   - Open your newly created app in the dashboard and click **Settings** (or open **Basic Information**).
   - Under **Basic Information**, copy your **Client ID**.
   - Click **View client secret** and copy your **Client Secret**.
4. **Enter Credentials in the App**
   - Open **What New Songs**. When prompted (or under **Settings → Spotify API Credentials**), paste your **Client ID** and **Client Secret** and click **Save Credentials**.
   - You can verify everything is working anytime in **Settings → Spotify API Diagnostics → Test Connection**.

---

## 2. How to Install the Web App on Your Phone

You can add the website to your phone's home screen so it opens full-screen and behaves like a native app, with its own app icon and saved data.

### iPhone / iPad (iOS Safari)
> **Important:** You must use **Safari** on iOS. In-app browsers (like opening a link inside Messages, Discord, or Instagram) and other iOS browsers do not support full-screen Home Screen web apps properly.

1. Open the What New Songs website URL in **Safari**.
2. Tap the **Share** icon (the square with an upward arrow) in Safari's toolbar.
3. Scroll down the share sheet and tap **Add to Home Screen**.
4. Confirm the name (`What New Songs`) and tap **Add** in the top-right corner.
5. Launch **What New Songs** from your Home Screen icon.

#### Tips for iOS
- **Keep your data safe**: iOS keeps storage for the Home Screen web app separate from regular Safari tabs. Always use the Home Screen icon once installed, and use **Settings → Data Backup & Transfer → Export Data** occasionally if you want a backup file.
- **Updating**: When the website is updated, the app automatically checks for new versions when opened and refreshes while keeping your followed artists, favorites, and cached releases.

---

### Android (Google Chrome)
> **Note:** **Google Chrome** is recommended on Android for full Progressive Web App (PWA) installation.

1. Open the What New Songs website URL in **Chrome**.
2. Tap the **⋮** (three vertical dots) menu in the top-right corner.
3. Tap **Install app** (if shown) or **Add to Home screen**.
4. If asked, choose **Install** (rather than creating a plain shortcut) and confirm.
5. Open **What New Songs** from your app drawer or Home Screen.

#### Tips for Android
- If **Install app** does not appear immediately, wait a few seconds for the page to finish loading or refresh once, then open the **⋮** menu again.
- You can back up or transfer your followed artists between devices anytime using **Settings → Data Backup & Transfer → Export Data / Import Data**.