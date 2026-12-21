(() => {
    const params = new URLSearchParams(window.location.search);
    const ids = params.getAll("communityId");
    const shares = params.getAll("shareId");
    if (shares.length) {
        if (ids.length || shares.length !== 1 || !/^[A-Za-z0-9_-]{8,160}$/.test(shares[0])) return;
        const button = document.querySelector("#open-fameally");
        if (button) button.href = "fameally://open?shareId=" + shares[0];
        const help = document.querySelector("#share-help");
        if (help) help.hidden = false;
        return;
    }
    if (ids.length !== 1 || !/^[a-f0-9]{64}$/.test(ids[0])) return;

    const sections = params.getAll("section");
    const section = sections.length === 1 && sections[0] === "comments" ? "&section=comments" : "";
    const openButton = document.querySelector("#open-fameally");
    if (openButton) openButton.href = "fameally://open?communityId=" + ids[0] + section;
})();
