// The C# half of the comparison. See ../tape.js. The test adds the exported Boing.cs files,
// each inside its own namespace, and the table in Cases.cs that lists them.
using System;
using System.Globalization;
using System.IO;
using System.Text;

public interface IProbe
{
    void Hit(); float Tick(float dt); float Move(float dt, bool floor, bool pressed, bool held); void BumpHead(); float Run(float dt, float axis); float[] Read();
}

public static class Probe
{
    public static void Main(string[] args)
    {
        var inv = CultureInfo.InvariantCulture;
        var text = new StringBuilder();
        foreach (string file in Directory.GetFiles(args[0], "*.tape"))
        {
            string[] tape = File.ReadAllLines(file);
            foreach (var entry in Cases.All)
            {
                IProbe boing = entry.Value();
                text.Append("# ").Append(entry.Key).Append(" @ ").Append(Path.GetFileNameWithoutExtension(file)).Append('\n');
                float x = 0f, y = 0f;
                bool onFloor = true;
                foreach (string line in tape)
                {
                    float[] v = Array.ConvertAll(line.Split(' '), s => float.Parse(s, inv));
                    if (v[5] == 1f) boing.Hit();
                    float dt = boing.Tick(v[0]);
                    y += boing.Move(dt, onFloor, v[3] == 1f, v[4] == 1f);
                    x += boing.Run(dt, v[6]);
                    onFloor = y <= v[1];
                    if (onFloor) y = v[1];
                    if (y >= v[2]) { y = v[2]; boing.BumpHead(); }
                    text.Append(y.ToString("F6", inv));
                    foreach (float n in boing.Read()) text.Append(' ').Append(n.ToString("F6", inv));
                    text.Append(' ').Append(x.ToString("F6", inv)).Append('\n');
                }
            }
        }
        File.WriteAllText(args[1], text.ToString());
    }
}
