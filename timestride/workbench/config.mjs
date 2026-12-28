export const config={
  "slug": "timestride",
  "fields": [
    {
      "id": "events",
      "label": "Timestamp log",
      "value": "2026-01-02T00:10:00+01:00\n2026-01-01T23:12:50Z\n2026-01-01T18:12:00-05:00\n2026-01-02T00:30:00Z",
      "kind": "text",
      "rows": 6
    },
    {
      "id": "width",
      "label": "UTC window",
      "value": "3600000",
      "kind": "select",
      "options": [
        [
          "3600000",
          "Hour"
        ],
        [
          "60000",
          "Minute"
        ],
        [
          "86400000",
          "Day"
        ]
      ]
    }
  ]
}
