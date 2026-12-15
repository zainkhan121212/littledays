# LittleDays 2.3.0 · Private Android Test Store build

Use this APK for private review with fictional data. The app contains public OAuth and RevenueCat SDK configuration. It is debuggable, bundles JavaScript locally and needs no Metro server. Never publish it to Play or a public download page. [RevenueCat requires Android Test Store builds to be debuggable](https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store).

## Upgrade and test

1. In the installed app, use You → Account and export to export a copy of your journal. Keep it private. Open the new APK and choose Update. If the certificate or package differs, keep the existing installation. The separate review package has a separate journal.
2. Exit the fictional sample. Tap Continue with Google or go to You → Account and export. Select the same Google account you previously used for Pro. Sign-in establishes the RevenueCat customer. It does not set up remote diary backup or a separate diary per person. The optional device lock protects the single local journal.
3. Go to You → Go Pro. Confirm your email and the displayed store prices. Cancel a purchase, then choose Test failed purchase. Both should leave the reader free and let you retry without restoring. Approve a monthly purchase and verify that the Pro status matches both the product and the RevenueCat dashboard.
4. Save one personal note. Under Books → Read month → Preview & export PDF, open the proof, then Make my PDF. Confirm that the PDF opens without triggering another checkout. Return to Pro for the latest purchase per product and renewal or expiration details.
5. Restart the app. Check silent sign-in, refresh status, then explicitly Restore purchases. A pending result blocks repeat checkout. If the store confirms a test order failed and restore finds no entitlement, use Close a failed test order. Never close a pending transaction.
6. Sign out under You → Account and export. Verify the Pro badge disappears. Use a different Google tester to check another plan. Billing identity and newly generated paid files are scoped per buyer. Local notes, photos and external exports remain on the phone. Signing out does not cancel a subscription.
7. While Pro is active no replacement plan is offered. Use Manage subscription if RevenueCat returns a store URL. Test Store may provide no cancellation link. Check its dashboard or let its accelerated test subscription expire. A lifetime purchase does not renew.

## Rebuild

The source ZIP omits credentials. Locally set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, EXPO_PUBLIC_REVENUECAT_TEST_KEY and EXPO_PUBLIC_REVENUECAT_PLUS_ID=littledays_pro. The Google Android OAuth client must match app.littledays.journal and the signing SHA-1 5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25. The Web client belongs in the same project. Configure Monthly, Annual and Lifetime packages in the current RevenueCat Test Store offering. Attach all three products to littledays_pro. Confirm prices, dates and receipts against the project dashboard.

Run npm ci, npx expo prebuild --platform android --no-install, then from android run:

```powershell
./gradlew.bat -PlittleDaysTestStore :app:assembleRelease --max-workers=4 "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64"
```

The Expo plugin configures the standalone test build when the property is present. Verify the Android debuggable flag and certificate. Without that flag, the native module rejects Test Store access before SDK configuration. Without an SDK key, the local practice screen is separate from real entitlements.

## Boundaries

Google sign-in uses the native SDK and local Google ID-token checks. The original google: customer ID format is retained. Subscription management depends on store support. Purchase history shows the last date per product, not a full invoice ledger. This internal build is not production billing. See [Pixel results](QA.md) for the tested sign-in and Test Store flows. Renewals, refunds and cross-device restoration still need verification.
