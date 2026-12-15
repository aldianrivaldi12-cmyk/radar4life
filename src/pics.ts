// Page pictures. All are Unsplash photos already kept in public/photos; a sharper copy loads over the local one.
export const PIC = {
  learn: "1764173039117-e1ef87b26ec4", savings2: "1764173038859-11b5bcf26d0f",
  email2: "1758525223125-2b04c32dc236", food: "1583258292688-d0213dc5a3a8",
  money: "1611095777904-271a798ed635", saved: "1759678595341-fb3d4412c55b", alerts: "1758525223047-f16c990b6e48", ideas: "1764173038859-11b5bcf26d0f",
  email: "1755003842792-9d2b7ad08862", submit: "1753351056544-7446ea89311c", best: "1693611596653-c73231aefd85", contact: "1758599668429-121d54188b9c",
  radar: "1659647475972-22674b51e9aa", map: "1786545638116-1e78f52d1783", day: "1761244646991-f2f506b34d5c", broadband: "1758598738092-a7cd486baadd",
  help: "1758599668429-121d54188b9c", january: "1790364368906-4994bf7a3964", savings: "1607863680198-23d4b2565df0", fuel: "1644246905181-c3753e9a82bd",
  explore: "1771153607881-7b1a0d54b396", venue: "1441984904996-e0b6ba687e04", privacy: "1496181133206-80ce9b88a853", wrong: "1764173039117-e1ef87b26ec4",
} as const;
export const bg = (id: string, w = 900) => `url(https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70), url(/photos/${id}.jpg)`;

// One clearly different picture per alert category.
export const CAT_PIC: Record<string, string> = {
  food: "1513104890138-7c749659a591", supermarket: "1583258292688-d0213dc5a3a8", shopping: "1771153607881-7b1a0d54b396", fashion: "1441984904996-e0b6ba687e04",
  beauty: "1522335789203-aabd1fc54bc9", home: "1554995207-c18c203602cb", tech: "1496181133206-80ce9b88a853", travel: "1684934899514-772e03714de5",
  entertainment: "1536440136628-849c177e76a1", tickets: "1470229722913-7c0e2dbbafd3", family: "1759678595341-fb3d4412c55b", fuel: "1695561324569-5e47c76dc0a3",
  services: "1709880945165-d2208c6ad2ec", bills: "1624258391922-0b3056c471e7", community: "1758599668429-121d54188b9c", freebies: "1549465220-1a8b9238cd48",
};
