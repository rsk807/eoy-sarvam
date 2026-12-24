// Paste the APK link here to turn the download button on.
const APK_URL = "";

const download = document.querySelector("#download");
if (APK_URL !== "" && download !== null) {
  download.setAttribute("href", APK_URL);
  download.textContent = "Download for Android";
  download.removeAttribute("aria-disabled");
}
