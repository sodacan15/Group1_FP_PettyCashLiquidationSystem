namespace PettyCash.Api;

/// <summary>Application error with an HTTP status, a stable code and optional field messages.</summary>
public sealed class AppError : Exception
{
    public int Status { get; }
    public string Code { get; }
    public Dictionary<string, string>? Fields { get; }

    public AppError(int status, string message, string code, Dictionary<string, string>? fields = null) : base(message)
    {
        Status = status;
        Code = code;
        Fields = fields;
    }
}
