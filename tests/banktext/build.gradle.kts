// Thử bộ đọc thông báo trên máy (android/.../BankText.kt) khớp với bộ đọc của máy chủ (apps-script/Bank.gs).
// node tests/banktext/mau.js && gradle -p tests/banktext run -q
plugins { kotlin("jvm") version "2.0.21"; application }
repositories { mavenCentral() }
dependencies { implementation("org.json:json:20240303") }
sourceSets { main { kotlin.srcDirs("."); kotlin.include("Thu.kt", "BankText.kt"); kotlin.srcDir("../../android/app/src/main/java/vn/sotay/app") } }
application { mainClass.set("ThuKt") }
