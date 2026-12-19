# 해외·국내 전시 데이터 소스 (v0.2)

ExhibitWeave가 외부 데이터를 쓰는 목적은 두 가지입니다.

- **전시 일정**(`kind: exhibitions`): 순회 개최지 일정 확인, 대여 후보가 지금 다른 곳에 걸려 있는지 확인
- **소장품**(`kind: collections`): 우리 수장고에 마땅한 대체품이 없을 때, 다른 기관의 비슷한 작품(대여 후보)을 찾기

## 연결 현황

| 국가 | 소스 | 종류 | 인증 | 상태 |
|---|---|---|---|---|
| 미국 | Art Institute of Chicago API | 전시 일정 | 없음 | 동작 (v0.1 그대로) |
| 프랑스 | Paris Open Data — Que faire à Paris ? | 전시 일정 | 없음 | 동작. 카테고리·태그 통합 변경에 대비해 필터 3단계 폴백 |
| 한국 | 한국문화정보원_한눈에보는문화정보조회서비스 (공공데이터포털 15138937, **OpenAPI**, XML, 자동승인) | 전시 일정 | 공공데이터포털 인증키 | 연결. 응답 필드명은 실제 키로 1회 확인 필요 |
| 일본 | Tokyo Museum Collection(ToMuCo) API | 소장품 | 없음 | 동작 |
| 이탈리아 | Europeana Search API (`COUNTRY:italy`) | 소장품 | Europeana 무료 키 | 동작 |
| 중국 | — | — | — | 연결 안 함 (아래 이유) |

## 설정

```bash
# 공공데이터포털 '일반 인증키(Decoding)' 값을 넣으세요. 코드가 URL 인코딩을 한 번 합니다.
forge variables set --encrypt EW_DATA_GO_KR_SERVICE_KEY <인증키>
# 이탈리아(Europeana)
forge variables set --encrypt EW_EUROPEANA_KEY <키>
forge deploy
```
- 키는 채팅·코드·커밋에 넣지 말고 위 명령으로만 등록하세요.
- 공공데이터포털 키는 승인 직후 바로 안 먹는 경우가 있습니다. 그때 화면에 "Service key not accepted yet" 안내가 나옵니다.
- **Encoding 키를 넣으면 이중 인코딩으로 인증 오류**가 납니다. 반드시 Decoding 키를 쓰세요.

## 한국 API 확인 순서 (키 승인 후 1회)
1. 공공데이터포털 → 마이페이지 → 활용신청 현황 → 해당 API의 "미리보기"에서 `period2`를 호출해 XML을 봅니다.
2. `<item>` 안의 태그 이름이 `title`, `startDate`, `endDate`, `place`, `realmName`, `area`와 같은지 확인합니다.
3. 다르면 `src/sources/kr-cultureinfo.ts`의 `field(b, ...)` 인자만 바꾸면 됩니다. 필드가 안 맞으면 앱이 빈 결과 대신 "item fields did not match" 안내를 띄웁니다.

참고로 박물관 업무에 더 직접적인 **전시정보(통합)** 연계 데이터(국립중앙박물관·국립현대미술관 등 23개 기관)도 공공데이터포털에 있습니다. 필요하면 다음 단계로 붙일 수 있습니다.

## 연결하지 않은 것과 이유

**일본 전시 일정** — Tokyo Art Beat·Artscape에는 공개 API가 없습니다. 페이지를 긁어 오는(스크래핑) 방식은 각 사이트 이용약관 확인이 먼저라 넣지 않았습니다. Japan Search(재팬 서치)는 SPARQL 엔드포인트(`https://jpsearch.go.jp/rdf/sparql`)가 있지만 소장품 메타데이터라 ToMuCo와 역할이 겹칩니다. 다음 확장 후보입니다. 문화유산 온라인은 참여 기관 연계용이라 별도 문의가 필요합니다.

**이탈리아 전시 일정** — 문화부(MiC)의 전시·행사 데이터(약 2만 5천 건, MiC.xsd XML, CC BY 3.0)는 실시간 API가 아니라 **일괄 내보내기 파일**입니다. Forge 예약 트리거로 주기적으로 받아 SQL에 적재하는 방식이 맞습니다(다음 단계). CulturaItalia SPARQL(dati.culturaitalia.it)은 시범 운영 표시가 있어 심사 시연용으로는 보류했습니다.

**중국** — 조사된 소스가 모두 **산업 박람회** 데이터입니다. 대한무역투자진흥공사(KOTRA) 해외전시회 정보(공공데이터포털 15135584, **파일데이터**), PredictHQ·10times 같은 상용 이벤트 API가 여기에 해당합니다. 박물관 전시품의 빛 노출과는 관계가 없어 연결하지 않았습니다. 화면에는 이유가 안내됩니다.

**상용 API(RapidAPI Events Italy, Ticketmaster, Klook 등)** — 유료·약관 제약이 있고 박물관 전시 일정의 신뢰도를 보장하지 않아 제외했습니다.

## 보안 메모
- 새 egress 호스트: `museumcollection.tokyo`, `api.europeana.eu`. manifest와 코드 allowlist(`src/sources/http.ts`)를 함께 바꿔야만 호출됩니다.
- 공공데이터포털 키는 규격상 URL에 들어갑니다. 에러 메시지에는 URL을 넣지 않습니다(`UpstreamError`).
- Europeana 키는 헤더(`X-Api-Key`)로 보내고, 거절될 때만 `wskey` 파라미터로 다시 시도합니다.
- 모든 외부 텍스트는 정제·길이 제한 후 `untrusted: true`로 표시해 Rovo에 넘깁니다(프롬프트 인젝션 방어).
