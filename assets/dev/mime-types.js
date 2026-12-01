/* MIME type lookup: extension -> type and type -> extensions. */
(() => {
  const M = "html,htm text/html|css text/css|js,mjs,cjs text/javascript|json application/json|jsonld application/ld+json|map application/json|xml application/xml|txt,text,log text/plain|csv text/csv|tsv text/tab-separated-values|md,markdown text/markdown|yaml,yml application/yaml|toml application/toml|ics text/calendar|vcf text/vcard|rtf application/rtf|svg image/svg+xml|png image/png|jpg,jpeg,jfif image/jpeg|gif image/gif|webp image/webp|avif image/avif|heic image/heic|heif image/heif|ico image/x-icon|bmp image/bmp|tif,tiff image/tiff|jxl image/jxl|psd image/vnd.adobe.photoshop|mp3 audio/mpeg|wav audio/wav|ogg,oga audio/ogg|opus audio/opus|flac audio/flac|aac audio/aac|m4a audio/mp4|weba audio/webm|mid,midi audio/midi|aiff,aif audio/aiff|amr audio/amr|mp4,m4v video/mp4|webm video/webm|ogv video/ogg|mov video/quicktime|avi video/x-msvideo|mkv video/x-matroska|wmv video/x-ms-wmv|flv video/x-flv|mpeg,mpg video/mpeg|3gp video/3gpp|ts video/mp2t|m3u8 application/vnd.apple.mpegurl|mpd application/dash+xml|woff font/woff|woff2 font/woff2|ttf font/ttf|otf font/otf|eot application/vnd.ms-fontobject|pdf application/pdf|zip application/zip|gz application/gzip|tar application/x-tar|tgz application/gzip|bz2 application/x-bzip2|xz application/x-xz|7z application/x-7z-compressed|rar application/vnd.rar|zst application/zstd|doc application/msword|docx application/vnd.openxmlformats-officedocument.wordprocessingml.document|xls application/vnd.ms-excel|xlsx application/vnd.openxmlformats-officedocument.spreadsheetml.sheet|ppt application/vnd.ms-powerpoint|pptx application/vnd.openxmlformats-officedocument.presentationml.presentation|odt application/vnd.oasis.opendocument.text|ods application/vnd.oasis.opendocument.spreadsheet|odp application/vnd.oasis.opendocument.presentation|epub application/epub+zip|wasm application/wasm|bin application/octet-stream|exe application/vnd.microsoft.portable-executable|msi application/x-msi|dmg application/x-apple-diskimage|apk application/vnd.android.package-archive|jar application/java-archive|deb application/vnd.debian.binary-package|rpm application/x-rpm|iso application/x-iso9660-image|sh application/x-sh|py text/x-python|rb text/x-ruby|php application/x-httpd-php|java text/x-java-source|c text/x-c|cpp,cc,cxx text/x-c++src|h text/x-c|go text/x-go|rs text/x-rust|tsx,jsx text/javascript|swift text/x-swift|kt text/x-kotlin|sql application/sql|graphql,gql application/graphql|proto text/plain|webmanifest application/manifest+json|rss application/rss+xml|atom application/atom+xml|gpx application/gpx+xml|kml application/vnd.google-earth.kml+xml|kmz application/vnd.google-earth.kmz|geojson application/geo+json|eml message/rfc822|stl model/stl|obj model/obj|gltf model/gltf+json|glb model/gltf-binary|usdz model/vnd.usdz+zip|3mf model/3mf|pem application/x-pem-file|crt,cer application/x-x509-ca-cert|p12,pfx application/x-pkcs12|torrent application/x-bittorrent|swf application/x-shockwave-flash|form application/x-www-form-urlencoded|multipart multipart/form-data";
  const rows = [];
  for (const entry of M.split("|")) {
    const [exts, type] = entry.split(" ");
    const cat = type.split("/")[0];
    rows.push([exts.split(",").map((e) => "." + e).join(" "), type, cat === "application" ? (/zip|tar|gzip|7z|rar|bzip|xz|zstd/.test(type) ? "archive" : /officedocument|msword|ms-|opendocument|pdf|epub|rtf/.test(type) ? "document" : "application") : cat]);
  }
  rows.find((r) => r[0] === ".form")[0] = "(form body)";
  rows.find((r) => r[0] === ".multipart")[0] = "(file upload body)";
  DV.table(DV.$("#tbl"), ["Extension", "MIME type", "Kind"], rows, {
    filter: DV.$("#q"),
    cell: (td, v, i) => { if (i === 1) td.append(DV.el("code", { class: "dv-copy", title: "Click to copy", text: v })); else { td.textContent = v; if (i === 0) td.className = "m"; else td.className = "soft"; } },
  });
  // File check: what type does the browser report for a file?
  DV.$("#file").onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const ext = (f.name.match(/\.([^.]+)$/) || [])[1] || "";
    const known = rows.find((r) => r[0].split(" ").includes("." + ext.toLowerCase()));
    DV.$("#fres").textContent = `${f.name}: the browser says ${f.type || "(unknown)"}${known ? `; the usual type for .${ext} is ${known[1]}` : ""}.`;
  };
})();
