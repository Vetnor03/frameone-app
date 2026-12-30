from pathlib import Path

SRC = Path(__file__).parents[1] / "src"
MAIN = (SRC / "frame_v2.5.1.ino").read_text()
PORTAL = (SRC / "device/ProvisioningPortal.cpp").read_text()


def test_paired_usb_retry_is_bounded_and_rechecks_power():
    code = MAIN.split("if (!startupWifiConnected) {", 1)[1].split("ProvisioningPortal::runBlocking()", 1)[0]
    assert "while (" not in code
    assert "if (pwrEarly.usbPresent && pairedOperationalFrame)" in code
    assert code.count("WiFiManagerV2::connectSaved(12000)") == 1
    assert code.index("connectSaved(12000)") < code.index("retryPower = readPowerSenseDebug()")
    assert "if (!pwrEarly.usbPresent)" in code
    assert "sleepAfterBatteryWifiFailure();" in code
    assert "showRechargeAndSleep" in code and "showRecoveryChargingAndSleep" in code


def test_recovery_uses_the_same_password_free_portal_and_preserves_pairing():
    assert "const bool recovery = DeviceIdentity::hasToken();" in PORTAL
    assert 'WiFi.softAP(apSsid.c_str(), nullptr, 1, 0, 1)' in PORTAL
    assert "esp_random()" not in PORTAL
    assert PORTAL.count("WiFi.softAP(") == 1
    assert "ScreenPairing::showWifiSetup(apSsid.c_str())" in PORTAL
    assert "DeviceIdentity::clear" not in PORTAL
    assert "if (!usbPresentNow() || !WiFi.softAP(" in PORTAL
    assert "WiFi.softAPdisconnect(true)" in PORTAL
    assert "if (recovery && (uint32_t)(millis() - openedAt) >= 600000UL)" in PORTAL
