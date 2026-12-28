export const config={
  "slug": "spanstride",
  "fields": [
    {
      "id": "spans",
      "label": "Incident intervals",
      "value": "-5, 10\n8, 15\n30, 35\n50, 53",
      "kind": "text",
      "rows": 6
    },
    {
      "id": "from",
      "label": "Window start",
      "value": 0,
      "kind": "number",
      "min": -2147483648,
      "max": 2147483647,
      "step": 1
    },
    {
      "id": "to",
      "label": "Window end",
      "value": 1440,
      "kind": "number",
      "min": -2147483648,
      "max": 2147483647,
      "step": 1
    },
    {
      "id": "target",
      "label": "Uptime target (%)",
      "value": 99,
      "kind": "number",
      "min": 0,
      "max": 100,
      "step": 0.001
    }
  ]
}
