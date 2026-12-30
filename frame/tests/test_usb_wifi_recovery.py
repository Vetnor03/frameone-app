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


def test_recovery_requires_displayed_key_and_preserves_pairing():
    assert "const bool recovery = DeviceIdentity::hasToken();" in PORTAL
    assert "esp_random()" in PORTAL
    assert 'WiFi.softAP(apSsid.c_str(), key, 1, 0, 1)' in PORTAL
    assert 'recovery ? key : nullptr' not in PORTAL
    assert 'WiFi.softAP(apSsid.c_str(), nullptr' not in PORTAL
    assert PORTAL.index('snprintf(key,') < PORTAL.index('WiFi.softAP(apSsid.c_str(), key')
    assert "ScreenPairing::showWifiSetup(apSsid.c_str(), key)" in PORTAL
    assert "DeviceIdentity::clear" not in PORTAL
    assert "if (!usbPresentNow())" in PORTAL
