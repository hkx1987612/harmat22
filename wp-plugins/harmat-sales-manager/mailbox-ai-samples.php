<?php
// Reviewed synthetic HU/ZH examples only. No IMAP payload, credentials or customer data.
defined('ABSPATH') || exit;
return [
    [
        'id' => 'reschedule', 'box' => 'sales',
        'subject' => ['申请更改预约时间', 'Időpont-módosítási kérés'],
        'summary' => ['客户想改约，但新时段尚未确认。确认前请勿取消原预约。', 'Az ügyfél új időpontot kér, de az még nincs megerősítve. Addig kéri a korábbi foglalás megtartását.'],
        'body' => [
            ['销售团队，你们好！', 'Kedves Értékesítők!'],
            ['很抱歉，之前约好的时间（2027 年 1 月 12 日）我还是不方便。请问能否改到以下时间？', 'A korábban egyeztetett időpont (2027. január 12.) sajnos mégsem megfelelő. Megoldható lenne az alábbi időpont?'],
            ['2027 年 1 月 14 日 16:30', '2027. január 14., 16:30'],
            ['请先告诉我这个时段是否还有空位。在此之前，请不要取消我原来的预约。', 'Kérem, előbb jelezzék, hogy szabad-e még ez az időpont. Addig ne töröljék a korábbi foglalásomat.'],
            ['谢谢！', 'Köszönöm!'],
        ],
        'reply' => ['您好！收到您的改约请求。我们会先确认新时段是否有空位，再回复您。在此之前不取消原预约。', 'Kedves Érdeklődő!

Köszönjük, hogy jelezte a változást. Először ellenőrizzük, hogy szabad-e a kért időpont, majd visszajelzünk. Addig nem töröljük az eredeti foglalását.

Üdvözlettel:
A Harmat Lakópark értékesítési csapata'],
    ],
    [
        'id' => 'parking', 'box' => 'sales',
        'subject' => ['D1-2-L4 · 房价与车位', 'D1-2-L4 · Vételár és gépkocsibeálló'],
        'summary' => ['客户想核实车位是否另购、阳台是否计入室内面积。目前仅咨询，暂不预订。', 'Az érdeklődő a beálló áráról és az erkély beszámításáról kérdez. Egyelőre nem kíván foglalni.'],
        'body' => [
            ['销售团队，你们好！', 'Tisztelt Értékesítési Csapat!'],
            ['我想了解一下 D1-2-L4 这套房。含税总价 62,500,000 福林 是否已经包含车位，还是需要另行购买？', 'A D1-2-L4 jelű lakás iránt érdeklődöm. A bruttó 62 500 000 Ft-os vételár tartalmazza a gépkocsibeállót is, vagy azt külön kell megvásárolni?'],
            ['这套房的室内面积是 49.46 平方米，不含 15.81 平方米的阳台，我理解得对吗？', 'Jól értem, hogy a 49,46 m²-es alapterületbe nem számít bele a 15,81 m²-es erkély?'],
            ['目前我只是想了解情况，暂时不打算预订这套房。', 'Egyelőre csak tájékozódom, a lakást még nem szeretném lefoglalni.'],
            ['非常感谢！', 'Köszönöm szépen!'],
        ],
        'reply' => ['您好！感谢您的咨询。我们会核对房价是否包含车位，以及室内面积和阳台面积的计算方式，再给您书面答复。您的来信仅按咨询处理，不作预订。', 'Kedves Érdeklődő!

Köszönjük megkeresését! Ellenőrizzük, hogy a vételár tartalmazza-e a beállót, és hogyan számítják a lakás, illetve az erkély területét. Erről írásban tájékoztatjuk. Megkeresését érdeklődésként kezeljük, foglalást nem rögzítünk.

Üdvözlettel:
A Harmat Lakópark értékesítési csapata'],
    ],
    [
        'id' => 'payment', 'box' => 'sales',
        'subject' => ['预付款与定金的结算', 'Az előleg és a foglaló elszámolása'],
        'summary' => ['客户称已转预付款，尚未付定金。需核实是否到账，以及预付款能否抵扣定金。', 'Az ügyfél szerint az előleget átutalta, a foglalót még nem. A jóváírást és a beszámítás lehetőségét kell ellenőrizni.'],
        'body' => [
            ['销售团队，你们好！', 'Kedves Értékesítők!'],
            ['我已转账支付 1,500,000 福林 的预付款，但还没支付定金。能否帮我查一下这笔款是否已到账？', 'Az 1 500 000 Ft előleget már átutaltam, a foglalót viszont még nem. Meg tudnák nézni, hogy az összeg beérkezett-e?'],
            ['已经转出的预付款可以抵扣报价中所列的 10% 定金吗？还是需要另行支付这笔定金？', 'Az ajánlatban szereplő 10%-os foglalóba beszámítják a már átutalt előleget, vagy azon felül kell fizetnem?'],
            ['谢谢你们的帮助！', 'Köszönöm a segítségüket!'],
        ],
        'reply' => ['您好！我们会请财务核查预付款是否到账，并根据您的报价文件核实预付款与定金的抵扣方式。麻烦提供报价编号。', 'Kedves Érdeklődő!

Köszönjük levelét! Pénzügyi kollégáinkkal ellenőrizzük, hogy az előleg beérkezett-e. Az ajánlat alapján utánanézünk annak is, hogy az előleg beszámítható-e a foglalóba. Kérjük, küldje el az ajánlat azonosítóját.

Üdvözlettel:
A Harmat Lakópark értékesítési csapata'],
    ],
    [
        'id' => 'handover', 'box' => 'sales',
        'subject' => ['D3-1-L6 · 何时可以入住？', 'D3-1-L6 · Mikor lehet beköltözni?'],
        'summary' => ['客户想区分主体结构完工、技术交接验收和实际入住时间。邮件中没有确认交房日期。', 'Az érdeklődő a szerkezetkész állapot, a műszaki átadás-átvétel és a beköltözés időpontját szeretné tisztázni. Nincs megerősített birtokbaadási dátum.'],
        'body' => [
            ['您好！', 'Jó napot kívánok!'],
            ['我看到 D3-1-L6 这套房的主体结构预计于 2027 年 4 月 完工。这个时间并不是交房时间，对吗？', 'A D3-1-L6 jelű lakás kapcsán azt olvastam, hogy a szerkezetkész állapot elérésének várható időpontja 2027 áprilisa. Ez nem a birtokbaadás időpontja, ugye?'],
            ['技术交接验收计划安排在什么时候？我们预计什么时候可以入住？', 'Mikorra tervezik a műszaki átadás-átvételt, és várhatóan mikor költözhetünk be?'],
            ['顺祝安好！', 'Üdvözlettel'],
        ],
        'reply' => ['您好！主体结构完工和交房是不同的节点。我们会核对最新工程计划，分别说明技术交接验收和入住的预计时间。', 'Kedves Érdeklődő!

A szerkezetkész állapot elérése és a birtokbaadás két külön mérföldkő. Ellenőrizzük az aktuális ütemtervet, és külön tájékoztatjuk a műszaki átadás-átvétel, valamint a beköltözés várható időpontjáról.

Üdvözlettel:
A Harmat Lakópark értékesítési csapata'],
    ],
    [
        'id' => 'finance', 'box' => 'sales',
        'subject' => ['银行贷款购房 · D2-F-L3', 'Banki finanszírozás · D2-F-L3'],
        'summary' => ['贷款仅做了预审，尚未获批。客户询问首期款的支付时间，并索取详细付款计划。', 'A hitelt még nem hagyták jóvá, csak előminősítés történt. Az érdeklődő az első részlet esedékességéről kérdez, és fizetési ütemezést kér.'],
        'body' => [
            ['您好！', 'Tisztelt Hölgyem/Uram!'],
            ['我们计划用部分银行贷款购买 D2-F-L3。目前只做了贷款预审，银行还没有正式批准贷款。', 'A D2-F-L3 jelű lakást részben hitelből vennénk meg. A bank még nem hagyta jóvá a hitelt, egyelőre csak előminősítés történt.'],
            ['首期 25% 的款项是否需要在签合同时支付？可以发一份详细的付款计划给我们吗？', 'A 25%-os első részletet a szerződés aláírásakor kell kifizetnünk? Kérhetnénk egy részletes fizetési ütemezést?'],
            ['提前感谢您的回复。', 'Válaszukat előre is köszönöm.'],
        ],
        'reply' => ['您好！感谢您的咨询。我们将核对该房源适用的付款计划，并在回复中单独列明首期款的到期时间。', 'Kedves Érdeklődő!

Köszönjük érdeklődését! Ellenőrizzük a lakásra vonatkozó fizetési ütemezést, és válaszunkban külön feltüntetjük az első részlet esedékességét.

Üdvözlettel:
A Harmat Lakópark értékesítési csapata'],
    ],
    [
        'id' => 'storage', 'box' => 'julia',
        'subject' => ['储藏室报价含税吗？', 'Tároló · nettó vagy bruttó ár?'],
        'summary' => ['需确认储藏室价格是否含税。客户只在无需搭购车位的前提下索取报价。', 'Tisztázandó az áfatartalom. Az ügyfél csak akkor kér ajánlatot a tárolóra, ha nem kötelező hozzá beállót venni.'],
        'body' => [
            ['Júlia，您好！', 'Kedves Júlia!'],
            ['这间 3.5 平方米 储藏室旁标注的价格是 2,100,000 福林。请问这是未税价还是含税价？', 'A 3,5 m²-es tároló mellett 2 100 000 Ft szerepel. Ez nettó vagy bruttó összeg?'],
            ['只有在不强制搭购车位的情况下，我才希望同时收到储藏室的报价。', 'Csak akkor kérnék ajánlatot a tárolóra is, ha nem kötelező hozzá beállót vásárolni.'],
            ['谢谢！', 'Köszönettel'],
        ],
    ],
    [
        'id' => 'plans', 'box' => 'julia',
        'subject' => ['厨房给排水预留点 · D2-3-L2', 'Konyhai kiállások · D2-3-L2'],
        'summary' => ['客户希望水槽移至对面墙边，不改通风竖井。需向施工方核实给排水点位能否改动及费用。', 'Az ügyfél a szemközti falhoz tenné a mosogatót, a szellőzőakna változatlan maradna. A kivitelezőtől kér választ a kiállások módosíthatóságára és költségére.'],
        'body' => [
            ['Júlia，您好！', 'Kedves Júlia!'],
            ['我们想把 D2-3-L2 厨房里的水槽移到对面的墙边，不打算改动通风竖井。', 'A D2-3-L2 lakás konyhájában szeretnénk a mosogatót a szemközti falhoz áthelyezni. A szellőzőaknához nem nyúlnánk.'],
            ['能否帮忙问一下施工方，给水和排水预留点能不能移位，以及是否会产生额外费用？', 'Meg tudná kérdezni a kivitelezőt, hogy a víz- és lefolyókiállások áthelyezhetők-e, és lenne-e ennek külön költsége?'],
            ['非常感谢！', 'Köszönöm szépen!'],
        ],
    ],
];
